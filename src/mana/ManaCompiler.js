/**
 * @import { CreateContextOptions } from 'node:vm';
 * 
 * @import ManaManager from './ManaManager.js';
 * @import { ManaAssembly, ManaRenderer, ManaParsingToken } from '#~/index.js';
 */

import { compileFunction, createContext } from 'node:vm';

import { manaUniquePrefix } from '#util/helpers.js';

export default class ManaCompiler {
  /**
   * @readonly
   * @type {ManaManager}
   */
  manager;

  /**
   * @param {ManaManager} manager
   */
  constructor(manager) {
    this.manager = manager;
  }

  /**
   * @param {ManaParsingToken[]} tokens
   * @returns {ManaAssembly}
   */
  assemble(tokens) {
    /**
     * @type {ManaAssembly}
     */
    const assembly = {
      code: '',
      state: {}
    };
    const key = manaUniquePrefix('$template');

    assembly.code += `  if(${key}_executed)\n    throw new Error('Template function already called');\n\n  ${key}_called = true;\n\n  return (async () => {\n    let ${key} = '';\n\n`;

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];

      if (token.executable) {
        if (token.decorators?.length) {
          const name = manaUniquePrefix('$decorators');

          assembly.code += `    ${key} += (${token.decorators.reduce((carry, value, index) => `await ${name}[${index}](${carry})`, token.value)});\n`;
          assembly.code += `    delete ${name};\n\n`;
          (assembly.state ??= {})[name] = token.decorators;
        } else
          assembly.code += `    ${key} += (${token.value});\n\n`;
      }
      else
        assembly.code += `    ${key} += ${JSON.stringify(token.value)};\n\n`;
    }

    assembly.code += `    return ${key};\n  })();\n`;
    assembly.state[`${key}_executed`] = false;

    console.log(tokens);
    console.log('-'.repeat(50));
    console.log(assembly.code);
    console.log('-'.repeat(50));

    return assembly;
  }

  /**
   * @param {ManaAssembly} assembly
   * @param {Record<*, *>} [data = {}]
   * @returns {ManaRenderer}
   */
  compile(assembly, data = undefined) {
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
    const dependencies = {
      ...this.manager.dependencies,
      ...assembly.state,
    };
    const fn = compileFunction(
      assembly.code,
      [],
      {
        parsingContext: createContext(context, contextOptions),
        contextExtensions: [createContext(dependencies, contextOptions)],
      },
    );

    return () => {
      /**
       * @type {string | number | NodeJS.Timeout | undefined}
       */
      let tid;

      return Promise.race([
        fn(),
        new Promise((_, reject) => tid = setTimeout(() => reject(new Error(`Template rendering timed out after ${this.manager.timeout}ms`)), this.manager.timeout)),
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
    const assembly = this.assemble(tokens);
    const fn = this.compile(assembly, data);

    return await fn();
  }

  /**
   * @param {string} template
   * @return {ManaParsingToken[]}
   */
  tokenize(template) {
    const tokens = /** @type {ManaParsingToken[]} */ ([]);

    let buffer = '';
    let index = 0;
    let char = template[index];

    main: do {
      const token = this.manager.try(this, template, index);

      if ((token || !char) && buffer)
        tokens.push({ type: 'LITERAL', source: buffer, value: buffer }), buffer = '';

      if (token)
        tokens.push(token), index += token.source.length - 1;
      else if (char)
        buffer += char;
    } while ((char = template[index + 1] ?? '', index++ < template.length));

    return tokens;
  }
}
