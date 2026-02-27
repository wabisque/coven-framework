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
        LITERAL: (context, input) => {
          const next = ({ '/': 'SEPARATOR', '\\': 'ESCAPE', '{': 'PARAMETER_START', '': 'END' })[input];

          if (!!next) {
            if (!!context.buffer)
              context.tokens.push({ type: 'LITERAL', value: context.buffer }), context.buffer = '';

            return next;
          }

          context.buffer += input;
        },
        SEPARATOR: (context, input) => {
          if (/[\\\/]/.test(input))
            return;

          context.tokens.push({ type: 'SEPARATOR', value: '/' });

          if (!input)
            return 'END';

          return input == '{' ? 'PARAMETER_START' : (context.buffer += input, 'LITERAL');
        },
        ESCAPE: (context, input, state) => {
          if (!input)
            throw new Error('Unexpected `END_OF_INPUT` after `\\`');

          if (state == 'PARAMETER_REGEX')
            context.buffer += input;
          else if (state == 'LITERAL') {
            if (/[\\\/]/.test(input))
              return 'SEPARATOR';

            if (input != '{')
              context.tokens.push({ type: 'SEPARATOR', value: '/' });

            context.buffer += input;
          }

          return state;
        },
        PARAMETER_START: (context, input) => {
          if (!/[A-Za-z_$]/.test(input))
            throw new Error(`Unexpected \`${input}\``);

          return (context.buffer += input, 'PARAMETER_NAME');
        },
        PARAMETER_NAME: (context, input) => {
          const next = ({ ':': 'PARAMETER_REGEXP_START', '?': 'PARAMETER_OPTIONAL', '}': 'PARAMETER_END' })[input];

          if (!!next) {
            if (context.tokens.some(token => token.type == 'PARAMETER' && token.value == context.buffer))
              throw new Error(`Duplicate parameter: \`${context.buffer}\``);

            return (context.tokens.push({ type: 'PARAMETER', value: context.buffer }), context.buffer = '', next);
          }

          if (!/[A-Za-z\d_$]/.test(input))
            throw new Error(`Unexpected \`${input}\``);

          context.buffer += input;
        },
        PARAMETER_REGEXP_START: (context, input) => {
          if (input != '(')
            throw new Error(`Unexpected \`${input}\` after \`:\``);

          return (context.buffer += input, context.braces += input, 'PARAMETER_REGEXP');
        },
        PARAMETER_REGEXP: (context, input) => {
          context.buffer += input;

          if (input == '\\')
            return 'ESCAPE';

          if (/[\(\[\{\<]/.test(input))
            context.braces += input;

          if (/[\)\]\}\>]/.test(input)) {
            const brace = ({ ')': '(', ']': '[', '}': '{', '>': '<' })[input];

            if (brace != context.braces.at(-1))
              throw new Error(`Unexpected \`${input}\``);

            context.braces = context.braces.slice(0, -1);

            if (!context.braces) {
              if (/\?\<[A-Za-z_$][A-Za-z\d_$]*\>/.test(context.buffer))
                throw new Error(`Invalid parameter regexp: \`${context.buffer}\``);

              return /** @type {RouteSignatureParsingToken} */ (context.tokens.at(-1)).regexp = context.buffer, context.buffer = '', 'PARAMETER_REGEXP_END';
            }
          }
        },
        PARAMETER_REGEXP_END: (context, input) => {
          const next = ({ '?': 'PARAMETER_OPTIONAL', '}': 'PARAMETER_END' })[input];

          if (!!next)
            return next;

          throw new Error(`Unexpected \`${input}\``);
        },
        PARAMETER_OPTIONAL: (context, input) => {
          /** @type {RouteSignatureParsingToken} */ (context.tokens.at(-1)).optional = true;

          if (input != '}')
            throw new Error(`Unexpected \`${input}\``);

          return 'PARAMETER_END';
        },
        PARAMETER_END: (context, input) => {
          if (input == '{')
            throw new Error('Unexpected `{` after `}`');

          const token = /** @type {RouteSignatureParsingToken} */ (context.tokens.at(-1)), other = context.tokens.findLast(token => token.type == 'PARAMETER' && !!token.optional);

          if (!!other && token != other)
            throw new Error(`Required parameter [${token.value}] cannot follow optional parameter [${other.value}]`);

          return ({ '/': 'SEPARATOR', '\\': 'ESCAPE', '': 'END' })[input] ?? 'LITERAL';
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
          const next = tokens[index + 1], previous = tokens[index - 1], regexp = !!token.regexp ? token.regexp.slice(1, -1) : `[^${RegExp.escape(next?.value?.[0] ?? '/')}]+`;

          result += `(${previous.type == 'SEPARATOR' ? previous.value : ''}(?<${token.value}>${regexp}))${!!token.optional ? '?' : ''}`;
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
