/**
 * @import { ErrorTraceEntry, ManaAssembly, ManaSourceMap } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { generateTrace } from '#util';

export default class ManaRuntimeError extends Error {
  /**
   * @readonly
   * @type {string}
   */
  get name() {
    return this.constructor.name;
  }

  /**
   * @param {ManaTemplate} template
   * @param {ManaAssembly} assembly
   * @param {Error} cause 
   * @param {ErrorOptions} [options]
   */
  constructor(template, assembly, cause, options = undefined) {
    super(cause.message, options);

    Error.captureStackTrace(this, new.target);

    const trace = generateTrace(cause);
    let stack = '';
    let labelled = false;

    for (let index = 0; index < trace.length; index++) {
      const entry = trace[index];
      const map = this._map(entry, template, assembly);

      if (map !== false) {
        entry.line = map ? (map.template.start.line + entry.line - map.target.start.line) : 1;
        entry.column = map
          ? (entry.line == map.template.start.line
            ? (map.template.start.column + (map.precise ? entry.column - map.target.start.column : 0))
            : entry.column)
          : 1;
        entry.span = map?.precise ? entry.span : 1;
        entry.source.lines = entry.preview
          ? [
            `${entry.file}:${entry.line}`,
            template.line(entry.line),
            `${' '.repeat(entry.column - 1)}${'^'.repeat(entry.span)}`,
          ]
          : [
            entry.anonymous
              ? `    at ${entry.file}:${entry.line}:${entry.column}`
              : `    at ${entry.function} (${entry.file}:${entry.line}:${entry.column})`,
          ];
      }

      stack += '\n'.repeat(Math.min(index, 1));

      if (!labelled && !entry.preview) {
        stack += `${this.name}: ${this.message}\n`;
        labelled = true;
      }

      stack += entry.source.lines.join('\n');
      stack += entry.preview ? '\n' : '';
    }

    // console.log(cause.stack);

    this.stack = stack;
  }

  /**
   * @private
   * @param {ErrorTraceEntry} entry 
   * @param {ManaTemplate} template
   * @param {ManaAssembly} assembly
   * @returns {(ManaSourceMap | false)?}
   */
  _map(entry, template, assembly) {
    if (entry.file != template.path)
      return false;

    if (!assembly.maps?.length)
      return null;

    let result = /** @type {ManaSourceMap?} */ (null);

    for (const map of assembly.maps) {
      const lineDiff = map.target.end.line - map.target.start.line;
      const colDiff = map.target.end.column - map.target.start.column;
      const carryLineDiff = result ? (result.target.end.line - result.target.start.line) : Infinity;
      const carryColDiff = result ? (result.target.end.column - result.target.start.column) : Infinity;
      const check = (map.target.start.line < entry.line || map.target.start.line == entry.line && map.target.start.column <= entry.column)
        && (map.target.end.line > entry.line || map.target.end.line == entry.line && map.target.end.column >= entry.column + entry.span - 1)
        && (lineDiff < carryLineDiff
          || lineDiff == carryLineDiff && colDiff < carryColDiff
          || lineDiff == carryLineDiff && colDiff == carryColDiff
          && (!result?.precise || map.precise));

      result = check ? map : result;
    }

    return result;
  }
}
