/**
 * @import { FiniteAutomatonTransition, ManaBlockContext, ManaToken } from '#~';
 * @import { ManaEngine } from '#mana';
 */

import { ManaDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaBlockDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    PARAMETER_START: (context, char = '') => {
      if (!/[(\s]/.test(char))
        throw new Error('Expected opening parenthesis or whitespace.');

      const braced = char == '(';

      context.index++;
      context.braces += context.params = braced ? char : '';

      return braced ? 'PARAMETER' : null;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    PARAMETER: (context, char = '') => {
      if (!char)
        throw new Error('Unexpected EOF.');

      const quoteRegexp = /['"`]/;
      const brace = context.braces.at(-1) ?? '';
      let change;

      if (context.cap.startsWith(char) && !context.braces)
        change = 'CAP';
      else if (char == '\\')
        change = 'ESCAPE';
      else if (char == '`' && brace == '$')
        change = 'INTERPOLATION';

      if (!change) {
        if (/['"`([{]/.test(char) && (char == brace || !quoteRegexp.test(brace)))
          context.braces = char == brace && quoteRegexp.test(brace) ? context.braces.slice(0, -1) : context.braces + char;
        else if (/[)\]}]/.test(char) && !quoteRegexp.test(brace)) {
          if (brace != ManaBlockDirective.BRACE_ENDS[/** @type {keyof typeof ManaBlockDirective.BRACE_ENDS} */ (char)])
            throw new Error('Unexpected closing brace.');

          context.braces = context.braces.slice(0, -1);
        }
      }

      if (change == 'CAP' && context.braces)
        throw new Error('Unexpected character.');

      context.index++;
      context.params += change == 'CAP' ? '' : char;

      return context.braces ? change : 'BODY';
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    ESCAPE: (context, char = '', state = null) => {
      if (!/['"`]$/.test(context.braces))
        throw new Error('Unexpected escape character.');

      context.index++;
      context.params += char;

      return state;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    INTERPOLATION: (context, char = '', state = null) => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : state;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    BODY: (context, char = '') => {
      context.body.push(...context.engine.tokenize(context.input.slice(context.index), context.regexp));
      context.index += context.body.reduce((carry, token) => carry + token.source.length, 0) + context.cap.length;

      if (!context.input.slice(0, context.index).endsWith(context.cap))
        throw new Error('Unexpected EOF.');

      return 'END';
    },
  };

  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _capRegexp;
  /**
   * @private
   * @readonly
   * @type {(params: string?) => string}
   */
  _head;
  /**
   * @private
   * @readonly
   * @type {boolean}
   */
  _parameterized;
  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _tabRegexp;
  /**
   * @private
   * @readonly
   * @type {(params: string?) => string}
   */
  _tail;

  /**
   * @param {string} tab
   * @param {boolean} [parameterized = false]
   * @param {number} [priority]
   */
  constructor(tab, parameterized = false, priority = undefined) {
    if (!tab)
      throw new Error('Tab cannot be an empty string.');

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new Error('Tab must be a valid identifier.');

    super(`@${tab}`, `@end${tab}`, priority);

    this._parameterized = parameterized;

    // @ts-ignore
    this._tabRegexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
    // @ts-ignore
    this._capRegexp = new RegExp(`^${RegExp.escape(this.cap)}(?![A-Za-z_\d])`);

    this._head = params => `${tab} ${params} {`;
    this._tail = () => '}';
  }

  /**
   * @private
   * @param {ManaEngine} engine
   * @param {string} tab
   * @param {string} cap
   * @param {RegExp} regexp
   * @param {string} input
   * @returns {ManaBlockContext}
   */
  static _createContext(engine, tab, cap, regexp, input) {
    return {
      engine,
      input,
      tab,
      cap,
      regexp,
      index: tab.length,
      braces: '',
      params: '',
      body: [],
    };
  }

  /**
   * @abstract
   * @param {ManaEngine} engine 
   * @param {string} source 
   * @param {number} index
   * @returns {ManaToken?}
   */
  engage(engine, source, index) {
    if (!this.test(source, index))
      return null;

    const input = source.slice(index);
    const automaton = new FiniteAutomaton(
      ManaBlockDirective._createContext(engine, this.tab, this.cap, this._capRegexp, input),
      ManaBlockDirective.TRANSITIONS,
      this._parameterized ? 'PARAMETER_START' : 'BODY',
      ['END'],
    );

    while (!automaton.next(input[automaton.context.index]) && automaton.context.index < input.length);

    automaton.next();

    if (!automaton.done)
      throw new Error('Unexpected EOF.');

    automaton.context.params = automaton.context.params.trim();

    return {
      type: 'BLOCK',
      source: input.slice(0, automaton.context.index),
      value: {
        head: this._head(automaton.context.params),
        body: automaton.context.body,
        tail: this._tail(automaton.context.params),
      },
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
    };
  }

  /**
   * @override
   * @param {string} source
   * @param {number} index
   * @returns {boolean}
   */
  test(source, index) {
    return this._tabRegexp.test(source.slice(index));
  }
}
