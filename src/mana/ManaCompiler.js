/**
 * @import { CreateContextOptions } from 'node:vm';
 * @import { ManaAssembly, ManaRenderFunction } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { compileFunction, createContext } from 'node:vm';
import { ManaRuntimeError } from '#mana';
import { generateTrace } from '#util';

export default class ManaCompiler {
  /**
   * @private
   * @readonly
   * @type {CreateContextOptions}
   */
  static _CONTEXT_OPTIONS = {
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
      const dependencies = this._template.inject(this._assembly.state);

      try {
        const func = /** @type {() => string} */ (compileFunction(this._assembly.code, undefined, {
          filename: this._template.path ?? undefined,
          parsingContext: createContext(this._data, /** @type {typeof ManaCompiler} */(this.constructor)._CONTEXT_OPTIONS),
          contextExtensions: [createContext(dependencies, /** @type {typeof ManaCompiler} */(this.constructor)._CONTEXT_OPTIONS)],
        }));

        this._function = (() => {
          /** @type {string} */
          let _html;
          /** @type {*} */
          let _error;

          return () => {
            if (_error)
              throw _error;

            try {
              return _html ??= func();
            } catch (/** @type {*} */ error) {
              throw _error = Error.isError(error) && !(error instanceof ManaRuntimeError)
                ? new ManaRuntimeError(this._template, this._assembly, error)
                : error;
            }
          };
        })();
      } catch (/** @type {*} */ error) {
        throw Error.isError(error) && !(error instanceof ManaRuntimeError)
          ? new ManaRuntimeError(this._template, this._assembly, error)
          : error;
      }
    }

    return this._function;
  }
}
