/**
 * @import { CreateContextOptions } from 'node:vm';
 * 
 * @import ManaManager from './ManaManager.js';
 * @import { ManaAssembly, ManaRenderer, ManaToken } from '#~/index.js';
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
   * @param {ManaToken[]} tokens
   * @returns {ManaAssembly}
   */
  assemble(tokens) {
    /**
     * @type {ManaAssembly}
     */
    const assembly = {
      code: '',
      accumulator: manaUniquePrefix('$accumulator'),
    };

    assembly.code += `  if(${assembly.accumulator}_executed)\n    throw new Error('Template function already called');\n\n  ${assembly.accumulator}_called = true;\n\n  return (async () => {\n    let ${assembly.accumulator} = '';\n\n`;

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];

      if (token.executable) {
        if (token.sanitizers?.length) {
          const name = manaUniquePrefix('$sanitizer');

          assembly.code += `    ${assembly.accumulator} += (${token.sanitizers.reduce((carry, value, index) => `await ${name}[${index}](${carry})`, token.value)});\n`;
          assembly.code += `    delete ${name};\n\n`;
          (assembly.sanitizers ??= {})[name] = token.sanitizers;
        } else
          assembly.code += `    ${assembly.accumulator} += (${token.value});\n\n`;
      }
      else
        assembly.code += `    ${assembly.accumulator} += ${JSON.stringify(token.value)};\n\n`;
    }

    assembly.code += `    return ${assembly.accumulator};\n  })();\n`;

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
      ...assembly.sanitizers,
      [`${assembly.accumulator}_executed`]: false,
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
   * @return {ManaToken[]}
   */
  tokenize(template) {
    const tokens = /** @type {ManaToken[]} */ ([]);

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
