/**
 * @import { CreateContextOptions } from 'node:vm';
 * 
 * @import ManaManager from './ManaManager.js';
 * @import { ManaToken } from '#~/index.js';
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { compileFunction, createContext } from 'node:vm';

export default class ManaCompiler {
  /**
   * @private
   * @readonly
   * @type {ManaManager}
   */
  _manager;

  /**
   * @param {ManaManager} manager
   */
  constructor(manager) {
    this._manager = manager;
  }

  /**
   * @param {ManaToken[]} tokens
   * @param {Record<*, *>} [data = {}]
   * @returns {() => Promise<string>}
   */
  compile(tokens, data = undefined) {
    /**
     * @type {CreateContextOptions}
     */
    const contextOptions = {
      codeGeneration: {
        strings: false,
        wasm: false,
      },
    };

    const context = { ...data };
    const dependencies = this._manager.dependencies;
    
    const prefix = '$template_scope_' + randomUUID().replace(/-/g, '_') + '_' + randomBytes(16).toString('hex');
    let code = `  if(${prefix}__called)\n    throw new Error('Template function already called');\n\n  ${prefix}__called = true;\n\n  return (async () => {\n    let ${prefix} = '';\n\n`;

    for(const token of tokens) {
      if(Array.isArray(token.value)) {
        if(token.value.length > 1 && !!token.prefix) {
          dependencies[token.prefix] = token.value.slice(1);
          code += `    ${prefix} += ${token.value.reduce((carry, value, index) => index == 0 ? `${value}` : `await ${token.prefix}[${index - 1}](${carry})`)};\n`;
          code += `    delete ${token.prefix};\n\n`;
        } else
          code += `    ${prefix} += (${token.value[0]});\n\n`;
      } else
        code += `    ${prefix} += ${JSON.stringify(token.value)};\n\n`;
    }

    code += `    return ${prefix};\n  })();\n`;
    
    dependencies[`${prefix}__called`] = false;

    const fn = compileFunction(
      code,
      [],
      {
        parsingContext: createContext(context, contextOptions),
        contextExtensions: [ createContext(dependencies, contextOptions) ],
      },
    );

    return () => {
      /**
       * @type {string | number | NodeJS.Timeout | undefined}
       */
      let tid;

      return Promise.race([
        fn(),
        new Promise((_, reject) => tid = setTimeout(() => reject(new Error(`Template rendering timed out after ${this._manager.timeout}ms`)), this._manager.timeout)),
      ])
        .finally(() => clearTimeout(tid));
    };
  }

  /**
   * @param {string} template
   * @param {Record<*, *>} [data = {}]
   * @returns {Promise<string>}
   */
  async render(template, data = {}) {
    const tokens = this.tokenize(template);
    const fn = this.compile(tokens, data);

    return await fn();
  }

  /**
   * @param {string} template
   * @return {ManaToken[]}
   */
  tokenize(template) {
    const tokens = /** @type {ManaToken[]} */ ([]);

    let buffer = '';
    let index = 0;
    let char = template[index];

    main: do {
      const token = this._manager.try(template, index);

      if((token || !char) && buffer)
        tokens.push({ type: 'LITERAL', source: buffer, value: buffer }), buffer = '';

      if(token)
        tokens.push(token), index += token.source.length - 1;
      else if(char)
        buffer += char;
    } while ((char = template[index + 1] ?? '', index++ < template.length));

    return tokens;
  }
}
