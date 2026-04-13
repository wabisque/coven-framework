/**
 * @import { CreateContextOptions } from 'node:vm';
 * @import { ManaAssembly, ManaRenderFunction } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { createContext, Script } from 'node:vm';
import { stringify } from '#internal/mana.js';
import { ManaRuntimeError } from '#mana';
import { encodeHtmlEntities } from '#util';

export default class ManaCompiler {
  /**
   * @private
   * @constant
   */
  static _HELPERS = {
    stringify,
    encodeHtmlEntities,
  };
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
   */
  constructor(template, assembly) {
    this._template = template;
    this._assembly = assembly;
  }

  /**
   * @returns {ManaRenderFunction}
   */
  compile() {
    return this._function ??= (() => {
      /** @type {Script} */
      let script;

      return (options = {}) => {
        let { data = {}, sections = {}, inserts = {} } = options;

        for (const key in data) {
          if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(key))
            throw new TypeError(`Invalid data key "${key}". Data keys must be valid JavaScript identifiers.`);
        }

        try {
          script ??= new Script(this._assembly.code, this._template.path);

          let state = {
            ...this._template.dependencies,
            ...data,
            [`$template_${this._template.hash}`]: this._template,
            [`$helpers_${this._template.hash}`]: /** @type {typeof ManaCompiler} */(this.constructor)._HELPERS,
            [`$subsections_${this._template.hash}`]: {},
            [`$subinserts_${this._template.hash}`]: {},
            [`$sections_${this._template.hash}`]: sections,
            [`$inserts_${this._template.hash}`]: inserts,
          };

          return script.runInContext(createContext(state, /** @type {typeof ManaCompiler} */(this.constructor)._CONTEXT_OPTIONS));
        } catch (/** @type {*} */ error) {
          throw Error.isError(error)
            ? new ManaRuntimeError(this._template, this._assembly, error)
            : error;
        }
      }
    })();
  }
}
