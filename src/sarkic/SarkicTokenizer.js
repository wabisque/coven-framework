/**
 * @import { FiniteAutomatonTransition, SarkicContext, SarkicToken } from '#~';
 */

import { FiniteAutomaton } from '#util';

export default class SarkicTokenizer {
  /**
   * @private
   * @readonly
   * @constant
   */
  static _BRACE_ENDS = {
    ')': '(',
    ']': '[',
  };
  /**
   * @private
   * @readonly
   * @constant
   */
  static _GENERAL_PATHS = {
    '/': 'SEPARATOR',
    '\\': 'ESCAPE',
    '{': 'PARAMETER',
    '': 'END',
  };
  /**
   * @private
   * @readonly
   * @constant
   */
  static _PARAMETER_PATHS = {
    ':': 'PARAMETER_REGEXP',
    '?': 'PARAMETER_OPTIONAL',
    '}': 'PARAMETER_END',
  };
  /**
   * @private
   * @readonly
   * @constant
   */
  static _TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    LITERAL: (context, char = '') => {
      context.type = 'LITERAL';

      if (char in this._GENERAL_PATHS)
        return this._converge(context, char);

      context.value = context.source += char;
      context.index++;
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    SEPARATOR: (context, char = '') => {
      context.type = 'SEPARATOR';

      if (char != '/')
        return this._converge(context, char);

      context.source += char;
      context.index++;
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    ESCAPE: (context, char = '', state = null) => {
      context.type = 'ESCAPE';

      if (context.value)
        return this._converge(context, char);

      if (!/[\\{]/.test(char))
        return this._cancel(context, char);

      context.source += char;
      context.value += char;
      context.index++;
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    PARAMETER: (context, char = '') => {
      context.type = 'PARAMETER';

      if (!/[A-Za-z_$\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" in route parameter at position ${context.index}. Expected parameter name or space " ".`);

      const valid = /[A-Za-z_$]/.test(char);

      context.source += char;
      context.value += valid ? char : '';
      context.index++;

      return valid ? 'PARAMETER_NAME' : null;
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    PARAMETER_NAME: (context, char = '') => {
      if (!/[A-Za-z_$:?}\d\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" after parameter name at position ${context.index}. Expected "}", "?", or ":".`);

      const change = /\s/.test(char) ? 'PARAMETER_NAME_END' : this._PARAMETER_PATHS[/** @type {keyof typeof this._PARAMETER_PATHS} */ (char)];

      if (change && context.tokens.some((token) => token.type == 'PARAMETER' && token.value == context.value))
        throw new Error(`Duplicate parameter "{${context.value}}". Each parameter name must be unique within a route.`);

      context.source += char;
      context.value += change ? '' : char;
      context.index++;

      return change;
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    PARAMETER_NAME_END: (context, char = '') => {
      if (!/[:?}\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" after parameter name at position ${context.index}. Expected "}", "?", or ":".`);

      context.source += char;
      context.index++;

      return this._PARAMETER_PATHS[/** @type {keyof typeof this._PARAMETER_PATHS} */ (char)];
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    PARAMETER_REGEXP: (context, char = '') => {
      if (!/[(\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" at position ${context.index}. Expected "(" to begin constraint pattern.`);

      const braced = char == '(';

      context.source += char;
      context.regexp += braced ? char : '';
      context.index++;

      return braced ? 'PARAMETER_REGEXP_VALUE' : null;
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    PARAMETER_REGEXP_VALUE: (context, char = '') => {
      context.source += char;
      context.regexp += char;

      if (char == ')' && !context.braces)
        return 'PARAMETER_REGEXP_END';

      const brace = context.braces.slice(-1);

      if (/[)\]]/.test(char) && !brace)
        throw new SyntaxError(`Unexpected character "${char}" at position ${context.index}.`);

      if (brace == '\\')
        context.braces = context.braces.slice(0, -1);
      else if (/[[()\]\\]/.test(char)) {
        if (brace == this._BRACE_ENDS[/** @type {keyof typeof this._BRACE_ENDS} */ (char)])
          context.braces = context.braces.slice(0, -1);
        else if (char != '[' || char != brace)
          context.braces += char;
      }

      context.index++;
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    PARAMETER_REGEXP_END: (context, char = '') => {
      if (!/[?}\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" in constraint pattern at position ${context.index}. Expected "}" or "?".`);

      context.source += char;
      context.index++;

      return this._PARAMETER_PATHS[/** @type {keyof typeof this._PARAMETER_PATHS} */ (char)];
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    PARAMETER_OPTIONAL: (context, char = '') => {
      if (!/[}\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" after pattern at position ${context.index}. Expected "}".`);

      context.source += char;
      context.optional = true;
      context.index++;

      return this._PARAMETER_PATHS[/** @type {keyof typeof this._PARAMETER_PATHS} */ (char)];
    },
    /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
    PARAMETER_END: (context, char = '') => {
      if (char == '{')
        throw new SyntaxError('Unexpected "{" immediately after "}". Parameters must be separated by literal or separator characters.');

      const token = context.tokens.findLast((token) => token.type == 'PARAMETER' && token.optional);

      if (token && !context.optional)
        throw new Error(`Required parameter "{${context.value}}" cannot follow optional parameter "{${token.value}?}". All required parameters must come before optional parameters.`);

      context.index++;

      return this._converge(context, char);
    },
  };

  /**
   * @private
   * @param {SarkicContext} context
   * @param {string} char
   * @returns {string}
   */
  static _cancel(context, char) {
    const change = this._GENERAL_PATHS[/** @type {keyof typeof this._GENERAL_PATHS} */ (char)];
    const token = context.tokens.at(-1);

    if (context.type == 'ESCAPE' && token?.type != 'SEPARATOR' && context.source) {
      context.tokens.push({ type: 'SEPARATOR', source: context.source, value: '/' });
      context.source = char;
      context.value = change && change != 'SEPARATOR' ? '' : char;
    } else if (change) {
      if (token?.type == 'LITERAL')
        token.value = token.source += context.source;
      else if (context.source)
        context.tokens.push({ type: 'LITERAL', source: context.source, value: context.source });

      if (change != 'END')
        context.type = /** @type {*} */ (change);

      context.source = char;
      context.value = change && change != 'SEPARATOR' ? '' : char;
    } else {
      context.type = 'LITERAL';
      context.value = context.source += char;

      if (token?.type == 'LITERAL') {
        context.value = context.source = token.source + context.source;
        context.tokens.pop();
      }
    }

    context.regexp = '';
    context.optional = false;
    context.index++;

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
      throw new SyntaxError(`Unclosed brace in constraint pattern. Missing "${context.braces.at(-1) === '(' ? ')' : ']'}".`);

    if (context.source) {
      /** @type {SarkicToken} */
      let token;

      if (context.type == 'PARAMETER') {
        token = {
          type: context.type,
          source: context.source,
          value: context.value,
          regexp: context.regexp || null,
          optional: context.optional,
        };
      } else
        token = { type: context.type, source: context.source, value: context.value };

      context.tokens.push(token);
    }

    const change = this._GENERAL_PATHS[/** @type {keyof typeof this._GENERAL_PATHS} */ (char)];

    context.source = char;
    context.value = change && change != 'SEPARATOR' ? '' : char;
    context.regexp = '';
    context.optional = false;
    context.index++;

    return change ?? 'LITERAL';
  }

  /**
   * @private
   * @returns {SarkicContext}
   */
  static _createContext() {
    return {
      type: 'LITERAL',
      tokens: [],
      index: 0,
      braces: '',
      source: '',
      value: '',
      regexp: '',
      optional: false,
    };
  }

  /**
   * @private
   * @readonly
   * @type {FiniteAutomaton<SarkicContext, string>}
   */
  _automaton;
  /**
   * @private
   * @readonly
   * @type {string}
   */
  _signature;

  /**
   * @param {string} signature
   */
  constructor(signature) {
    this._signature = signature;

    this._automaton = new FiniteAutomaton(new.target._createContext(), new.target._TRANSITIONS, 'LITERAL', ['END']);
  }

  /**
   * @returns {SarkicToken[]}
   */
  tokenize() {
    if (!this._automaton.done) {
      if (!this._automaton.run(this._signature))
        throw new SyntaxError('Unexpected end of route signature. Missing "}" to close parameter.');

      if (this._automaton.context.tokens.length) {
        const token = this._automaton.context.tokens.length > 1 && this._automaton.context.tokens.at(-1)?.type == 'SEPARATOR'
          ? this._automaton.context.tokens.pop()
          : undefined;

        if (this._automaton.context.tokens[0].type != 'SEPARATOR')
          this._automaton.context.tokens.unshift(token ?? { type: 'SEPARATOR', source: '/', value: '/' });
      }
    }

    return this._automaton.context.tokens;
  }
}
