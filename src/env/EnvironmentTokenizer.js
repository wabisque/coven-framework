/**
 * @import { EnvironmentParsingContext, EnvironmentParsingToken, FiniteAutomatonTransition } from '#~';
 */

import FiniteAutomaton from '#util/FiniteAutomaton.js';

export default class EnviromentTokenizer {
  /**
   * @readonly
   * @constant
   * @type {Readonly<Record<string, string>>}
   */
  static BRACED_TRANSITIONS = {
    ':': 'BRACED_VARIABLE_DIRECTION',
    '-': 'BRACED_VARIABLE_FALLBACK',
    '+': 'BRACED_VARIABLE_FALLBACK',
    '}': 'BRACED_VARIABLE_END',
  };

  /**
   * @readonly
   * @constant
   * @type {Readonly<Record<string, string>>}
   */
  static GENERAL_TRANSITIONS = {
    '\\': 'ESCAPE',
    '$': 'VARIABLE',
    '': 'END',
  };

  /**
   * @readonly
   * @constant
   * @type {Readonly<Record<string, FiniteAutomatonTransition<EnvironmentParsingContext, string>>>}
   */
  static TRANSITIONS = {
    LITERAL: (context, char = '') => {
      context.type = 'LITERAL';

      if (char in this.GENERAL_TRANSITIONS)
        return this._converge(context);

      context.buffer = context.source += char;
    },
    ESCAPE: (context, char = '') => {
      context.type = 'ESCAPE';

      if (!/[$\\]/.test(char))
        return this._cancel(context, char);

      return this._converge(context, char);
    },
    VARIABLE: (context, char = '') => {
      context.type = 'VARIABLE';

      if (!/[A-Za-z_{]/.test(char))
        return this._cancel(context, char);

      const braced = char == '{';

      context.source += char;
      context.buffer += braced ? '' : char;

      return braced ? 'BRACED_VARIABLE' : 'VARIABLE_NAME';
    },
    VARIABLE_NAME: (context, char = '') => {
      if (!/[A-Za-z_\d]/.test(char))
        return this._converge(context, char);

      context.source += char;
      context.buffer += char;
    },
    BRACED_VARIABLE: (context, char = '') => {
      if (!/[A-Za-z_\s]/.test(char))
        return this._cancel(context, char);

      const valid = /[A-Za-z_]/.test(char);

      context.source += char;
      context.buffer += valid ? char : '';

      return valid ? 'BRACED_VARIABLE_NAME' : null;
    },
    BRACED_VARIABLE_NAME: (context, char = '') => {
      if (!/[A-Za-z_:+-}\d\s]/.test(char))
        return this._cancel(context, char);

      context.source += char;
      context.buffer += /[A-Za-z_\d]/.test(char) ? char : '';
      context.direction = char == '-' ? 'DEFAULT' : (char == '+' ? 'ALTERNATE' : null);
      context.force = char == ':';

      return /\s/.test(char) ? 'BRACED_VARIABLE_NAME_END' : this.BRACED_TRANSITIONS[char];
    },
    BRACED_VARIABLE_NAME_END: (context, char = '') => {
      if (!/[-+:}\s]/.test(char))
        return this._cancel(context, char);

      context.source += char;
      context.direction = char == '-' ? 'DEFAULT' : (char == '+' ? 'ALTERNATE' : null);
      context.force = char == ':';

      return this.BRACED_TRANSITIONS[char];
    },
    BRACED_VARIABLE_DIRECTION: (context, char = '') => {
      if (!/[-+\s]/.test(char))
        return this._cancel(context, char);

      context.source += char;
      context.direction = char == '-' ? 'DEFAULT' : (char == '+' ? 'ALTERNATE' : null);

      return this.BRACED_TRANSITIONS[char];
    },
    BRACED_VARIABLE_FALLBACK: (context, char = '') => {
      if (!/[A-Za-z_\s]/.test(char))
        return this._cancel(context, char);

      const valid = /[A-Za-z_]/.test(char);

      context.source += char;
      context.fallback = valid ? char : '';

      return valid ? 'BRACED_VARIABLE_FALLBACK_NAME' : null;
    },
    BRACED_VARIABLE_FALLBACK_NAME: (context, char = '') => {
      if (!/[A-Za-z_}\d\s]/.test(char))
        return this._cancel(context, char);

      context.source += char;
      context.fallback += /[A-Za-z_\d]/.test(char) ? char : '';

      return /\s/.test(char) ? 'BRACED_VARIABLE_FALLBACK_END' : (char == '}' ? 'BRACED_VARIABLE_END' : null);
    },
    BRACED_VARIABLE_FALLBACK_END: (context, char = '') => {
      if (!/[}\s]/.test(char))
        return this._cancel(context, char);

      context.source += char;

      return char == '}' ? 'BRACED_VARIABLE_END' : null;
    },
    BRACED_VARIABLE_END: (context, char = '') => this._converge(context, char),
  };

  /**
   * @private
   * @readonly
   * @type {FiniteAutomaton<EnvironmentParsingContext, string>}
   */
  _automaton;

  /**
   * @param {string} value
   */
  constructor(value) {
    this._automaton = new FiniteAutomaton(
      value,
      {
        type: 'LITERAL',
        buffer: '',
        source: '',
        fallback: '',
        direction: null,
        force: false,
        tokens: [],
      },
      new.target.TRANSITIONS,
      'LITERAL',
      ['END'],
    );
  }

  /**
   * @private
   * @param {EnvironmentParsingContext} context
   * @param {string} [char = '']
   * @returns {string}
   */
  static _cancel(context, char = '') {
    const change = (this.GENERAL_TRANSITIONS[char]);
    const token = context.tokens.at(-1);

    if (change) {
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
      context.buffer = '';
    } else {
      context.type = 'LITERAL';
      context.buffer = context.source += char;

      if (token?.type == 'LITERAL') {
        context.buffer = context.source = token.source + context.source;
        context.tokens.pop();
      }
    }

    context.fallback = '';
    context.direction = null;
    context.force = false;

    return change ?? 'LITERAL';
  }

  /**
   * @private
   * @param {EnvironmentParsingContext} context
   * @param {string} [char = '']
   * @returns {string}
   */
  static _converge(context, char = '') {
    context.tokens.push({
      type: context.type,
      source: context.source,
      value: context.buffer,
      fallback: context.fallback || undefined,
      direction: context.direction || undefined,
      force: context.force,
    });

    const change = this.GENERAL_TRANSITIONS[char];

    context.source = char;
    context.buffer = change ? '' : char;
    context.fallback = '';
    context.direction = null;
    context.force = false;

    return change ?? 'LITERAL';
  }

  /**
   * @returns {EnvironmentParsingToken[]}
   */
  tokenize() {
    return this._automaton.run().tokens;
  }
}
