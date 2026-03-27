/**
 * @import { SarkicParseResult } from '#~';
 */

import { SarkicTokenizer } from '#sarkic';

export default class SarkicParser {
  /**
   * @private
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @readonly
   * @type {SarkicParseResult}
   */
  _result;
  /**
   * @private
   * @readonly
   * @type {SarkicTokenizer}
   */
  _tokenizer;

  /**
   * @param {string} signature
   */
  constructor(signature) {
    this._tokenizer = new SarkicTokenizer(signature);

    this._result = { regexp: /(?:)/, signature: '', specificity: 0 };
    this._done = false;
  }

  /**
   * @returns {SarkicParseResult}
   */
  parse() {
    if (!this._done) {
      const tokens = this._tokenizer.tokenize();
      let pattern = '';

      for (let index = 0; index < tokens.length; index++) {
        const token = tokens[index];

        switch (token.type) {
          case 'SEPARATOR':
            if (index < tokens.length - 1 && tokens[index + 1].type != 'PARAMETER')
              pattern += token.value;

            this._result.signature += token.value;

            break;
          case 'PARAMETER': {
            const next = tokens[index + 1];
            const previous = tokens[index - 1];
            // @ts-ignore
            const regexp = token.regexp ? token.regexp.slice(1, -1) : `[^${RegExp.escape(next?.value[0] ?? '/')}]+`;

            pattern += `(${previous?.type == 'SEPARATOR' ? previous.value : ''}(?<${token.value}>${regexp}))${token.optional ? '?' : ''}`;
            this._result.signature += `{${token.value}${token.regexp ? `:${token.regexp}` : ''}${token.optional ? '?' : ''}}`;
            this._result.specificity += 1;

            break;
          }
          case 'LITERAL':
            this._result.specificity += tokens[index + 1]?.type != 'ESCAPE' ? 2 : 0;
          default:
            // @ts-ignore
            pattern += RegExp.escape(token.value);
            this._result.signature += token.value;
        }
      }

      this._result.regexp = new RegExp(`^${pattern}$`);

      this._done = true;
    }

    return this._result;
  }
}
