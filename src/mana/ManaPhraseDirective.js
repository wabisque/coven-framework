/**
 * @import { FiniteAutomatonTransition, ManaEngine, ManaGenerator, ManaPhraseContext, ManaPhraseToken } from '#~';
 */

import { ManaDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaPhraseDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
    PARAMETER_START: (context, char = '') => {
      if (!/[(\s]/.test(char))
        throw new Error('Expected opening parenthesis or whitespace.');

      const braced = char == '(';

      context.index++;
      context.braces += context.params = braced ? char : '';

      return braced ? 'PARAMETER' : null;
    },
    /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
    PARAMETER: (context, char = '') => {
      if (!char) throw new Error('Unexpected EOF.');

      const quoteRegexp = /[''`]/;
      const brace = context.braces.at(-1) ?? '';
      let change;

      if (char == '\\') change = 'ESCAPE';
      else if (char == '`' && brace == '$') change = 'INTERPOLATION';

      if (!change) {
        if (
          /[''`([{]/.test(char) &&
          (char == brace || !quoteRegexp.test(brace))
        )
          context.braces =
            char == brace && quoteRegexp.test(brace)
              ? context.braces.slice(0, -1)
              : context.braces + char;
        else if (/[)\]}]/.test(char) && !quoteRegexp.test(brace)) {
          if (
            brace !=
            ManaPhraseDirective.BRACE_ENDS[
              /** @type {keyof typeof ManaPhraseDirective.BRACE_ENDS} */ (char)
            ]
          )
            throw new Error('Unexpected closing brace.');

          context.braces = context.braces.slice(0, -1);
        }
      }

      context.index++;
      context.params += char;

      return context.braces ? change : 'END';
    },
    END: () => { },
  };

  /**
   * @private
   * @readonly
   * @type {ManaGenerator}
   */
  _code;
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
  _regexp;

  /**
   * @param {string} tab
   * @param {number} [priority]
   * @param {boolean} [parameterized = false]
   * @param {(param: string?) => string} [code = params => `${tab}${params ? ` ${params}` : ''}`]
   */
  constructor(
    tab,
    priority = undefined,
    parameterized = false,
    code = (params) => `${tab}${params ? ` ${params}` : ''}`,
  ) {
    if (!tab) throw new Error('Tab cannot be an empty string.');

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new Error('Tab must be a valid identifier.');

    super(`@${tab}`, undefined, priority);

    this._parameterized = parameterized;
    this._code = code;

    // @ts-ignore
    this._regexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
  }

  /**
   * @private
   * @param {string} tab
   * @return {ManaPhraseContext}
   */
  static _createContext(tab) {
    return {
      tab,
      index: tab.length,
      braces: '',
      params: '',
    };
  }

  /**
   * @override
   * @param {ManaEngine} engine
   * @param {string} source
   * @param {number} index
   * @returns {ManaPhraseToken?}
   */
  engage(engine, source, index) {
    if (!this.test(source, index)) return null;

    const input = source.slice(index);
    const automaton = new FiniteAutomaton(
      ManaPhraseDirective._createContext(this.tab),
      ManaPhraseDirective.TRANSITIONS,
      this._parameterized ? 'PARAMETER_START' : 'END',
      ['END'],
    );

    while (
      !automaton.next(input[automaton.context.index]) &&
      automaton.context.index < input.length
    );

    if (!automaton.done) throw new Error('Unexpected EOF.');

    automaton.context.params = automaton.context.params.replace(
      /(^\s*\(\s*)|(\s*\)\s*$)/g,
      '',
    );

    return {
      type: 'PHRASE',
      source: input.slice(0, automaton.context.index),
      value: this._code(automaton.context.params),
      tab: this.tab,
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
    return this._regexp.test(source.slice(index));
  }
}
