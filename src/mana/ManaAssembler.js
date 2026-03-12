/**
 * @import { ManaAssembly, ManaDecorator, ManaToken } from '#~';
 * @import { ManaEngine } from '#mana';
 */

import { getPrefix } from '#internal/mana.js';
import { ManaTokenizer } from '#mana';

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
   * @returns {ManaAssembly}
   */
  assemble() {
    if (!this._done) {
      const tokens = this._tokenizer.tokenize();
      const key = getPrefix('$template');
      const namespaces = [];

      this._assembly.code += `  if(${key}_executed)\n    throw new Error('Template function already called');\n\n  ${key}_called = true;\n\n  return (async () => {\n    let ${key} = '';`;

      for (let index = 0; index < tokens.length; index++) {
        const conversion = this._covert(tokens[index], key, 2);

        if (Array.isArray(conversion)) {
          this._assembly.code += `\n\n${conversion[0]}`;

          for (const key in conversion[1]) {
            this._assembly.state[key] = conversion[1][key];
            namespaces.push(key);
          }
        } else if (conversion)
          this._assembly.code += `\n\n${conversion}`;
      }

      this._assembly.code += `\n\n    ${namespaces.map(namespace => `delete ${namespace}`).join('\n    ')}\n\n    return ${key};\n  })();\n`;
      this._assembly.state[`${key}_executed`] = false;

      this._done = true;
    }

    return this._assembly;
  }

  /**
   * @private
   * @param {string} prefix
   * @param {ManaToken} token
   * @param {number} [indent = 0]
   * @returns {(string | [code: string, decorators: Record<string, ManaDecorator[]>])?}
   */
  _covert(token, prefix, indent = 0) {
    if (!token.value)
      return null;

    const spaces = '  '.repeat(indent);
    
    if(token.type == 'PHRASE')
      return `${spaces}${token.value};`;

    if (token.type == 'EXPRESSION') {
      if (!token.value.decorators.length)
        return `${spaces}${prefix} += (${token.value.code});`;

      const namespace = getPrefix('$decorators');

      return [
        `${spaces}${prefix} += ${token.value.decorators.reduce((carry, _, index) => `await ${namespace}[${index}](${carry})`, `(${token.value.code})`)};`,
        { [namespace]: token.value.decorators },
      ];
    }

    if (token.type == 'BLOCK') {
      /** @type {Record<string, ManaDecorator[]>} */
      const decorators = {};
      let code = `${spaces}${token.value.head}`;

      for (let index = 0; index < token.value.body.length; index++) {
        const conversion = this._covert(token.value.body[index], prefix, indent + 1);

        code += index == 0 ? '\n' : '\n\n';

        if (Array.isArray(conversion)) {
          code += conversion[0];

          for (const key in conversion[1])
            decorators[key] = conversion[1][key];
        } else if (conversion)
          code += conversion;
      }

      code += `${token.value.body.length ? `\n${spaces}` : ''}${token.value.tail}`;

      if (token.tether) {
        for (const link of token.tether) {
          const conversion = this._covert(link, prefix, indent);

          if (Array.isArray(conversion)) {
            code += ' ' + conversion[0].trimStart();

            for (const key in conversion[1])
              decorators[key] = conversion[1][key];
          } else if (conversion)
            code += ' ' + conversion.trimStart();
        }
      }

      return [code, decorators];
    }

    return `${spaces}${prefix} += ${JSON.stringify(token.value)};`;
  }
}
