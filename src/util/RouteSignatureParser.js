/**
 * @import { RouteSignatureParsingContext, RouteSignatureParsingToken } from '#~/index.js';
 */

import FiniteAutomaton from './FiniteAutomaton.js';

export default class RouteSignatureParser {
  /**
   * @private
   * @type {FiniteAutomaton<RouteSignatureParsingContext, string>}
   */
  _automaton;

  /**
   * @param {string} source
   */
  constructor(source) {
    this._automaton = new FiniteAutomaton(
      '/' + source,
      { tokens: [], buffer: '', braces: '' },
      {
        LITERAL: (context, char = '') => {
          const next = { '/': 'SEPARATOR', '\\': 'ESCAPE', '{': 'PARAMETER_START', '': 'END' }[char];

          if (next) {
            if (context.buffer)
              context.tokens.push({ type: 'LITERAL', value: context.buffer }), context.buffer = '';

            return next;
          }

          context.buffer += char;
        },
        SEPARATOR: (context, char = '') => {
          if (/[\\/]/.test(char))
            return;

          context.tokens.push({ type: 'SEPARATOR', value: '/' });

          if (!char)
            return 'END';

          return char == '{' ? 'PARAMETER_START' : (context.buffer += char, 'LITERAL');
        },
        ESCAPE: (context, char = '', state = null) => {
          if (!char)
            throw new Error('Unexpected `END_OF_INPUT` after `\\`');

          if (state == 'PARAMETER_REGEX')
            context.buffer += char;
          else if (state == 'LITERAL') {
            if (/[\\/]/.test(char))
              return 'SEPARATOR';

            if (char != '{')
              context.tokens.push({ type: 'SEPARATOR', value: '/' });

            context.buffer += char;
          }

          return state;
        },
        PARAMETER_START: (context, char = '') => {
          if (!/[A-Za-z_$]/.test(char))
            throw new Error(`Unexpected \`${char}\``);

          return (context.buffer += char, 'PARAMETER_NAME');
        },
        PARAMETER_NAME: (context, char = '') => {
          const next = { ':': 'PARAMETER_REGEXP_START', '?': 'PARAMETER_OPTIONAL', '}': 'PARAMETER_END' }[char];

          if (next) {
            if (context.tokens.some(token => token.type == 'PARAMETER' && token.value == context.buffer))
              throw new Error(`Duplicate parameter: \`${context.buffer}\``);

            return (context.tokens.push({ type: 'PARAMETER', value: context.buffer }), context.buffer = '', next);
          }

          if (!/[A-Za-z\d_$]/.test(char))
            throw new Error(`Unexpected \`${char}\``);

          context.buffer += char;
        },
        PARAMETER_REGEXP_START: (context, char = '') => {
          if (char != '(')
            throw new Error(`Unexpected \`${char}\` after \`:\``);

          return (context.buffer += char, context.braces += char, 'PARAMETER_REGEXP');
        },
        PARAMETER_REGEXP: (context, char = '') => {
          context.buffer += char;

          if (char == '\\')
            return 'ESCAPE';

          if (/[([{<]/.test(char))
            context.braces += char;

          if (/[)\]}ƒ>]/.test(char)) {
            const brace = { ')': '(', ']': '[', '}': '{', '>': '<' }[char];

            if (brace != context.braces.at(-1))
              throw new Error(`Unexpected \`${char}\``);

            context.braces = context.braces.slice(0, -1);

            if (!context.braces) {
              if (/\?\<[A-Za-z_$][A-Za-z\d_$]*\>/.test(context.buffer))
                throw new Error(`Invalid parameter regexp: \`${context.buffer}\``);

              return /** @type {RouteSignatureParsingToken} */ (context.tokens.at(-1)).regexp = context.buffer, context.buffer = '', 'PARAMETER_REGEXP_END';
            }
          }
        },
        PARAMETER_REGEXP_END: (context, char = '') => {
          const next = { '?': 'PARAMETER_OPTIONAL', '}': 'PARAMETER_END' }[char];

          if (next)
            return next;

          throw new Error(`Unexpected \`${char}\``);
        },
        PARAMETER_OPTIONAL: (context, char = '') => {
          /** @type {RouteSignatureParsingToken} */ (context.tokens.at(-1)).optional = true;

          if (char != '}')
            throw new Error(`Unexpected \`${char}\``);

          return 'PARAMETER_END';
        },
        PARAMETER_END: (context, char = '') => {
          if (char == '{')
            throw new Error('Unexpected `{` after `}`');

          const token = /** @type {RouteSignatureParsingToken} */ (context.tokens.at(-1)), other = context.tokens.findLast(token => token.type == 'PARAMETER' && token.optional);

          if (other && token != other)
            throw new Error(`Required parameter [${token.value}] cannot follow optional parameter [${other.value}]`);

          return { '/': 'SEPARATOR', '\\': 'ESCAPE', '': 'END' }[char] ?? 'LITERAL';
        },
      },
      'LITERAL',
    );
  }

  /**
   * @param {string} source
   * @returns {RegExp}
   */
  static compile(source) {
    return new this(source).compile();
  }

  /**
   * @returns {RegExp}
   */
  compile() {
    return new RegExp(this._assemble(this._tokenize()));
  }

  /**
   * @param {RouteSignatureParsingToken[]} tokens
   * @returns {string}
   */
  _assemble(tokens) {
    let result = '';

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];

      switch (token.type) {
        case 'SEPARATOR':
          if (index < tokens.length - 1 && tokens[index + 1].type != 'PARAMETER')
            result += token.value;
          break;
        case 'PARAMETER': {
          // @ts-ignore
          const next = tokens[index + 1], previous = tokens[index - 1], regexp = token.regexp ? token.regexp.slice(1, -1) : `[^${RegExp.escape(next?.value?.[0] ?? '/')}]+`;

          result += `(${previous.type == 'SEPARATOR' ? previous.value : ''}(?<${token.value}>${regexp}))${token.optional ? '?' : ''}`;
          break;
        }
        case 'LITERAL':
          // @ts-ignore
          result += RegExp.escape(token.value);
          break;
      }
    }

    return '^' + result + '$';
  }

  /**
   * @returns {RouteSignatureParsingToken[]}
   */
  _tokenize() {
    return this._automaton.run().tokens;
  }
}
