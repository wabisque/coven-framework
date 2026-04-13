/**
 * @import { SarkicParseResult } from '#~';
 */

import { SarkicTokenizer } from '#sarkic';

export default class SarkicParser {
  /**
   * @private
   * @type {SarkicParseResult | undefined}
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
  }

  /**
   * @returns {SarkicParseResult}
   */
  parse() {
    if (!this._result) {
      const tokens = this._tokenizer.tokenize();
      let pattern = '^/?';
      let signature = '';
      let specificity = 0;

      for (let index = 0; index < tokens.length; index++) {
        const token = tokens[index];

        switch (token.type) {
          case 'SEPARATOR':
            if (index < tokens.length - 1 && tokens[index + 1].type != 'PARAMETER')
              pattern += token.value;

            signature += token.value;

            break;
          case 'PARAMETER': {
            const next = tokens[index + 1];
            const previous = tokens[index - 1];
            // @ts-ignore
            const regexp = token.regexp ? token.regexp.slice(1, -1) : `[^${RegExp.escape(next?.value[0] ?? '/')}]+`;

            pattern += `(${previous?.type == 'SEPARATOR' ? previous.value : ''}(?<${token.value}>${regexp}))${token.optional ? '?' : ''}`;
            signature += `{${token.value}${token.regexp ? `:${token.regexp}` : ''}${token.optional ? '?' : ''}}`;
            specificity += 1;

            break;
          }
          case 'LITERAL':
            specificity += tokens[index + 1]?.type != 'ESCAPE' ? 2 : 0;
          default:
            // @ts-ignore
            pattern += RegExp.escape(token.value);
            signature += token.value;
        }
      }

      pattern += '/?$';

      this._result = { pattern, signature, specificity };
    }

    return this._result;
  }
}
