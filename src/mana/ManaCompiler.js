/**
 * @import { CreateContextOptions } from 'node:vm';
 * 
 * @import { ManaRenderFunction } from '#~';
 * @import ManaEngine from '#mana/ManaEngine.js';
 */

import { compileFunction, createContext } from 'node:vm';

import ManaAssembler from '#mana/ManaAssembler.js';
import { clone } from '#util/helpers.js';

export default class ManaCompiler {
  /**
   * @readonly
   * @type {Readonly<CreateContextOptions>}
   */
  static CONTEXT_OPTIONS = {
    codeGeneration: {
      strings: false,
      wasm: false,
    },
  };

  /**
   * @private
   * @readonly
   * @type {ManaAssembler}
   */
  _assembler;
  /**
   * @private
   * @readonly
   * @type {Record<string, *>}
   */
  _data;
  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  _engine;
  /**
   * @private
   * @type {Error | undefined}
   */
  _error;
  /**
   * @private
   * @type {ManaRenderFunction | undefined}
   */
  _func;
  /**
   * @private
   * @type {string | undefined}
   */
  _render;

  /**
   * 
   * @param {ManaEngine} engine 
   * @param {string} template 
   * @param {Record<string, *>} [data = {}] 
   */
  constructor(engine, template, data = undefined) {
    for (const key in data) {
      if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(key))
        throw new Error(`Invalid data field name "${key}".`);
    }

    this._engine = engine;
    this._assembler = new ManaAssembler(this._engine, template);
    this._data = clone(data) ?? {};

    this._done = false;
  }

  compile() {
    if (!this._func) {
      const { code, state } = this._assembler.assemble();
      const dependencies = this._engine.inject(state);
      const func = compileFunction(
        code,
        undefined,
        {
          parsingContext: createContext(this._data, ManaCompiler.CONTEXT_OPTIONS),
          contextExtensions: [createContext(dependencies, ManaCompiler.CONTEXT_OPTIONS)],
        }
      );

      this._func = async () => {
        if (this._error)
          throw this._error;

        if (this._render == null) {
          /** @type {string | number | NodeJS.Timeout | undefined} */
          let timeoutHandle;

          try {
            this._render = await Promise.race([
              func(),
              new Promise((_, reject) => timeoutHandle = setTimeout(() => reject(new Error(`Template rendering timed out after ${this._engine.maxTimeout}ms`)), this._engine.maxTimeout)),
            ]);
          } catch (error) {
            this._error = /** @type {Error} */ (error);
          } finally {
            clearTimeout(timeoutHandle);
          }
        }

        return /** @type {string} */ (this._render);
      };
    }

    return this._func;
  }
}
