/**
 * @import { ManaAssembly } from '#~';
 * @import ManaEngine from '#mana/ManaEngine.js';
 */

import { getPrefix } from '#internal/mana.js';
import ManaTokenizer from '#mana/ManaTokenizer.js';

export default class ManaAssembler {
  /**
   * @private
   * @readonly
   * @type {ManaAssembly}
   */
  _assembly;
  /**
   * @private
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @readonly
   * @type {ManaTokenizer}
   */
  _tokenizer;

  /**
   * @param {ManaEngine} engine
   * @param {string} template
   */
  constructor(engine, template) {
    this._tokenizer = new ManaTokenizer(engine, template);

    this._assembly = { code: '', state: {} };
    this._done = false;
  }

  /**
   * 
   * @returns {ManaAssembly}
   */
  assemble() {
    if (!this._done) {
      const tokens = this._tokenizer.tokenize();
      const key = getPrefix('$template');

      this._assembly.code += `  if(${key}_executed)\n    throw new Error('Template function already called');\n\n  ${key}_called = true;\n\n  return (async () => {\n    let ${key} = '';\n\n`;

      for (let index = 0; index < tokens.length; index++) {
        const token = tokens[index];

        if (token.executable) {
          if (token.decorators?.length) {
            const name = getPrefix('$decorators');

            this._assembly.code += `    ${key} += (${token.decorators.reduce((carry, value, index) => `await ${name}[${index}](${carry})`, token.value)});\n`;
            this._assembly.code += `    delete ${name};\n\n`;
            (this._assembly.state ??= {})[name] = token.decorators;
          } else
            this._assembly.code += `    ${key} += (${token.value});\n\n`;
        }
        else
          this._assembly.code += `    ${key} += ${JSON.stringify(token.value)};\n\n`;
      }

      this._assembly.code += `    return ${key};\n  })();\n`;
      this._assembly.state[`${key}_executed`] = false;

      this._done = true;
    }

    return this._assembly;
  }
}
