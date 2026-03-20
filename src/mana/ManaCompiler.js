/**
 * @import { CreateContextOptions } from 'node:vm';
 * @import { ManaAssembly, ManaRenderFunction } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { compileFunction, createContext } from 'node:vm';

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
      const func = /** @type {() => string} */ (compileFunction(code, undefined, {
        parsingContext: createContext(this._data, /** @type {typeof ManaCompiler} */(this.constructor).CONTEXT_OPTIONS),
        contextExtensions: [createContext(dependencies, /** @type {typeof ManaCompiler} */(this.constructor).CONTEXT_OPTIONS)],
      }));

      this._function = (() => {
        /** @type {string | undefined} */
        let html;
        /** @type {Error | undefined} */
        let error;

        return () => {
          if (error)
            throw error;

          try {
            return html ??= func();
          } catch (err) {
            throw error = /** @type {Error} */ (err);
          }
        };
      })();
    }

    return this._function;
  }
}
