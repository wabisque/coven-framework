/**
 * @import { ManaAssembly, ManaDecorator, ManaToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { generatePrefix } from '#internal/mana.js';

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
   * @type {ManaTemplate}
   */
  _template;
  /**
   * @private
   * @readonly
   * @type {ManaToken[]}
   */
  _tokens;

  /**
   * @param {ManaTemplate} template
   * @param {ManaToken[]} tokens
   */
  constructor(template, tokens) {
    this._template = template;
    this._tokens = tokens;

    this._assembly = { prefix: generatePrefix('$output_'), code: '', state: {} };
    this._done = false;
  }

  /**
   * @returns {ManaAssembly}
   */
  assemble() {
    if (!this._done) {
      const namespaces = [];

      this._assembly.code += `let ${this._assembly.prefix} = '';`;

      for (let index = 0; index < this._tokens.length; index++) {
        const conversion = this._covert(this._tokens[index], this._assembly.prefix);

        if (Array.isArray(conversion)) {
          this._assembly.code += `\n\n${conversion[0]}`;

          for (const key in conversion[1]) {
            this._assembly.state[key] = conversion[1][key];
            namespaces.push(key);
          }
        } else if (conversion)
          this._assembly.code += `\n\n${conversion}`;
      }

      this._assembly.code += `\n\n${namespaces.map((namespace) => `delete ${namespace}`).join('\n')}\n\nreturn ${this._assembly.prefix};`;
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

    if (token.type == 'PHRASE')
      return `${spaces}${token.value};`;

    if (token.type == 'EXPRESSION') {
      if (!token.value.decorators.length)
        return `${spaces}${prefix} += (${token.value.code});`;

      const namespace = generatePrefix('$decorators_');

      return [
        `${spaces}${prefix} += ${namespace}.reduce((carry, decorator) => decorator(carry), (${token.value.code}));`,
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
