/**
 * @import { CreateContextOptions } from 'node:vm';
 * @import { ErrorTraceEntry, ManaAssembly, ManaRenderFunction, ManaSourceMap } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { compileFunction, createContext } from 'node:vm';
import { generateTrace } from '#util';

export default class ManaCompiler {
  /**
   * @readonly
   * @type {CreateContextOptions}
   */
  static CONTEXT_OPTIONS = {
    codeGeneration: { strings: false, wasm: false },
    microtaskMode: 'afterEvaluate',
  };

  /**
   * @private
   * @readonly
   * @type {ManaAssembly}
   */
  _assembly;
  /**
   * @private
   * @readonly
   * @type {Record<string, *>}
   */
  _data;
  /**
   * @private
   * @type {ManaRenderFunction | undefined}
   */
  _function;
  /**
   * @private
   * @readonly
   * @type {ManaTemplate}
   */
  _template;

  /**
   *
   * @param {ManaTemplate} template
   * @param {ManaAssembly} assembly
   * @param {Record<string, *>} data
   */
  constructor(template, assembly, data) {
    for (const key in data) {
      if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(key))
        throw new TypeError(`Invalid data key "${key}". Data keys must be valid JavaScript identifiers.`);
    }

    this._template = template;
    this._assembly = assembly;
    this._data = data;

    this._done = false;
  }

  compile() {
    if (!this._function) {
      const { code, state } = this._assembly;
      const dependencies = this._template.inject(state);

      try {
        const func = /** @type {() => string} */ (compileFunction(code, undefined, {
          filename: this._template.path ?? undefined,
          parsingContext: createContext(this._data, /** @type {typeof ManaCompiler} */(this.constructor).CONTEXT_OPTIONS),
          contextExtensions: [createContext(dependencies, /** @type {typeof ManaCompiler} */(this.constructor).CONTEXT_OPTIONS)],
        }));

        this._function = (() => {
          /** @type {string} */
          let _html;
          /** @type {Error} */
          let _error;

          return () => {
            if (_error)
              throw _error;

            try {
              return _html ??= func();
            } catch (/** @type {*} */ error) {
              throw this._transform(_error = error);
            }
          };
        })();
      } catch (/** @type {*} */ error) {
        throw this._transform(error);
      }
    }

    return this._function;
  }

  /**
   * @private
   * @param {ErrorTraceEntry} entry
   * @returns {(ManaSourceMap | false)?}
   */
  _fetchMap(entry) {
    if (entry.file != this._template.path)
      return false;

    return this._assembly.maps.reduce((carry, map) => {
      const mapLineDiff = map.target.end.line - map.target.start.line;
      const mapColumnDiff = map.target.end.column - map.target.start.column;
      const carryLineDiff = carry ? carry.target.end.line - carry.target.start.line : Infinity;
      const carryColumnDiff = carry ? carry.target.end.column - carry.target.start.column : Infinity;
      const check = (map.target.start.line < entry.line || map.target.start.line == entry.line && map.target.start.column <= entry.column)
        && (map.target.start.line > entry.line || map.target.end.line == entry.line && map.target.end.column >= entry.column + entry.span - 1)
        && (mapLineDiff < carryLineDiff
          || mapLineDiff == carryLineDiff && mapColumnDiff < carryColumnDiff
          || mapLineDiff == carryLineDiff && mapColumnDiff == carryColumnDiff
          && (!carry?.precise || map.precise));

      if (check)
        return map;

      return carry;
    }, /** @type {ManaSourceMap?} */(null));
  }

  /**
   * @private
   * @param {Error} error
   * @returns {Error}
   */
  _transform(error) {
    const lines = (error.stack ?? '').split(/\n|\r|\n\r/);
    const trace = generateTrace(error);

    console.log(this._assembly.code);
    console.log(error.stack);

    for (const entry of trace) {
      const map = this._fetchMap(entry);

      if (map !== false) {
        /** @type {string[]} */
        const replacements = [];
        const lineOffset = map ? entry.line - map.target.start.line : 0;
        const columnOffset = map
          ? (lineOffset == 0 ? map.template.start.column + (map.precise ? entry.column - map.target.start.column : 0) : entry.column) - 1
          : 0;

        if (entry.preview) {
          console.log(map);
          const line = (map ? map.template.start.line : 1) + lineOffset;
          const span = map?.precise ? entry.span : 1;

          replacements.push(
            `${this._template.path}:${line}`,
            this._template.line(line),
            `${' '.repeat(columnOffset)}${'^'.repeat(span)}`,
          );
        } else {
          const line = lineOffset + 1;
          const column = columnOffset + 1;
          const spaces = entry.source.lines[0].length - entry.source.lines[0].trimStart().length;

          replacements.push(
            ' '.repeat(spaces) + (entry.anonymous
              ? `at ${this._template.path}:${line}:${column}`
              : `at ${entry.function} (${this._template.path}:${line}:${column})`)
          );
        }

        lines.splice(entry.source.index, replacements.length, ...replacements);
      }
    }

    error.stack = lines.join('\n');

    return error;
  }
}
