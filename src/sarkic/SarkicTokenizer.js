/**
 * @import { FiniteAutomatonTransition, SarkicContext, SarkicToken } from '#~';
 */

import { FiniteAutomaton } from '#util';

export default class SarkicTokenizer {
  /**
   * @readonly
   * @constant
   * @type {Readonly<Record<string, string>>}
   */
  static BRACE_ENDS = {
    ')': '(',
    ']': '[',
  };
  /**
   * @readonly
   * @constant
   * @type {Readonly<Record<string, string>>}
   */
  static GENERAL_PATHS = {
    '/': 'SEPARATOR',
    '\\': 'ESCAPE',
    '{': 'PARAMETER',
    '': 'END',
  };
  /**
   * @readonly
   * @constant
   * @type {Readonly<Record<string, string>>}
   */
  static PARAMETER_PATHS = {
    ':': 'PARAMETER_REGEXP',
    '?': 'PARAMETER_OPTIONAL',
    '}': 'PARAMETER_END'
  };
  /**
   * @readonly
   * @constant
   * @type {Readonly<Record<string, FiniteAutomatonTransition<SarkicContext, string>>>}
   */
  static TRANSITIONS = {
    LITERAL: (context, char = '') => {
      context.type = 'LITERAL';

      if (char in this.GENERAL_PATHS)
        return this._converge(context, char);

      context.buffer = context.source += char;
    },
    SEPARATOR: (context, char = '') => {
      context.type = 'SEPARATOR';

      if (char != '/')
        return this._converge(context, char);

      context.source += char;
    },
    ESCAPE: (context, char = '', state = null) => {
      context.type = 'ESCAPE';

      if (context.buffer)
        return this._converge(context, char);

      if (!/[\\{]/.test(char))
        return this._cancel(context, char);

      context.source += char;
      context.buffer += char;
    },
    PARAMETER: (context, char = '') => {
      context.type = 'PARAMETER';

      if (!/[A-Za-z_$\s]/.test(char))
        throw new Error(`Unexpected "${char}"`);

      const valid = /[A-Za-z_$]/.test(char);

      context.source += char;
      context.buffer += valid ? char : '';

      return valid ? 'PARAMETER_NAME' : null;
    },
    PARAMETER_NAME: (context, char = '') => {
      if (!/[A-Za-z_$:?}\d\s]/.test(char))
        throw new Error(`Unexpected "${char}"`);

      const change = /\s/.test(char) ? 'PARAMETER_NAME_END' : this.PARAMETER_PATHS[char];

      if (change && context.tokens.some(token => token.type == 'PARAMETER' && token.value == context.buffer))
        throw new Error(`Duplicate parameter: "${context.buffer}"`);

      context.source += char;
      context.buffer += change ? '' : char;

      return change;
    },
    PARAMETER_NAME_END: (context, char = '') => {
      if (!/[:?}\s]/.test(char))
        throw new Error(`Unexpected "${char}"`);

      context.source += char;

      return this.PARAMETER_PATHS[char];
    },
    PARAMETER_REGEXP: (context, char = '') => {
      if (!/[(\s]/.test(char))
        throw new Error(`Unexpected "${char}"`);

      const braced = char == '(';

      context.source += char;
      context.regexp += braced ? char : '';

      return braced ? 'PARAMETER_REGEXP_VALUE' : null;
    },
    PARAMETER_REGEXP_VALUE: (context, char = '') => {
      context.source += char;
      context.regexp += char;

      if (char == ')' && !context.braces)
        return 'PARAMETER_REGEXP_END';

      const brace = context.braces.slice(-1);

      if (/[)\]]/.test(char) && !brace)
        throw new Error(`Unexpected "${char}"`);

      if (brace == '\\')
        context.braces = context.braces.slice(0, -1);
      else if (/[[()\]\\]/.test(char)) {
        if (brace == this.BRACE_ENDS[char])
          context.braces = context.braces.slice(0, -1);
        else if (char != '[' || char != brace)
          context.braces += char;
      }
    },
    PARAMETER_REGEXP_END: (context, char = '') => {
      if (!/[?}\s]/.test(char))
        throw new Error(`Unexpected "${char}"`);

      context.source += char;

      return this.PARAMETER_PATHS[char];
    },
    PARAMETER_OPTIONAL: (context, char = '') => {
      if (!/[}\s]/.test(char))
        throw new Error(`Unexpected "${char}"`);

      context.source += char;
      context.optional = true;

      return this.PARAMETER_PATHS[char];
    },
    PARAMETER_END: (context, char = '') => {
      if (char == '{')
        throw new Error('Unexpected "{" after "}"');

      const token = context.tokens.findLast(token => token.type == 'PARAMETER' && token.optional);

      if (token && !context.optional)
        throw new Error(`Required parameter [${context.buffer}] cannot follow optional parameter [${token.value}]`);

      return this._converge(context, char);
    },
  };

  /**
   * @private
   * @readonly
   * @type {FiniteAutomaton<SarkicContext, string>}
   */
  _automaton;
  /**
   * @private
   * @type {boolean}
   */
  _done;

  /**
   * @param {string} signature
   */
  constructor(signature) {
    this._automaton = new FiniteAutomaton(
      signature,
      {
        type: 'LITERAL',
        tokens: [],
        braces: '',
        source: '',
        buffer: '',
        regexp: '',
        optional: false,
      },
      new.target.TRANSITIONS,
      'LITERAL',
      ['END'],
    );

    this._done = false;
  }

  /**
   * @private
   * @param {SarkicContext} context
   * @param {string} char
   * @returns {string}
   */
  static _cancel(context, char) {
    const change = this.GENERAL_PATHS[char];
    const token = context.tokens.at(-1);

    if (context.type == 'ESCAPE' && token?.type != 'SEPARATOR' && context.source) {
      context.tokens.push({
        type: 'SEPARATOR',
        source: context.source,
        value: '/',
      });

      context.source = char;
      context.buffer = change && change != 'SEPARATOR' ? '' : char;
    } else if (change) {
      if (token?.type == 'LITERAL')
        token.value = token.source += context.source;
      else if (context.source) {
        context.tokens.push({
          type: 'LITERAL',
          source: context.source,
          value: context.source,
        });
      }

      if (change != 'END')
        context.type = /** @type {*} */ (change);

      context.source = char;
      context.buffer = change && change != 'SEPARATOR' ? '' : char;
    } else {
      context.type = 'LITERAL';
      context.buffer = context.source += char;

      if (token?.type == 'LITERAL') {
        context.buffer = context.source = token.source + context.source;
        context.tokens.pop();
      }
    }

    context.regexp = '';
    context.optional = false;

    return change ?? 'LITERAL';
  }

  /**
   * @private
   * @param {SarkicContext} context
   * @param {string} char
   * @returns {string}
   */
  static _converge(context, char) {
    if (context.braces)
      throw new Error('Unclosed brace');

    if (context.source) {
      context.tokens.push({
        type: context.type,
        source: context.source,
        value: context.buffer,
        regexp: context.regexp || undefined,
        optional: context.optional,
      });
    }

    const change = this.GENERAL_PATHS[char];

    context.source = char;
    context.buffer = change && change != 'SEPARATOR' ? '' : char;
    context.regexp = '';
    context.optional = false;

    return change ?? 'LITERAL';
  }

  /**
   * @returns {SarkicToken[]}
   */
  tokenize() {
    const tokens = this._automaton.run().tokens;

    if (!this._done) {
      if (tokens.length) {
        const token = tokens.length > 1 && tokens.at(-1)?.type == 'SEPARATOR' ? tokens.pop() : undefined;

        if (tokens[0].type != 'SEPARATOR') {
          tokens.unshift(token ?? {
            type: 'SEPARATOR',
            source: '/',
            value: '/',
          });
        }
      }

      this._done = true;
    }

    console.log(tokens);

    return tokens;
  }
}
