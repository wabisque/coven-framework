/**
 * @import { FiniteAutomatonTransition, ManaEngine, ManaGenerator, ManaPhraseContext, ManaPhraseToken, ManaTemplate } from '#~';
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
        throw new SyntaxError(`Expected "(" or whitespace after @${context.tab}, got "${char}".`);

      const braced = char == '(';

      context.index++;
      context.braces += context.params = braced ? char : '';

      return braced ? 'PARAMETER' : null;
    },
    /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
    PARAMETER: (context, char = '') => {
      if (!char)
        throw new SyntaxError(`Unexpected end of file in @${context.tab} parameters.`);

      const quoteRegexp = /[''`]/;
      const brace = context.braces.at(-1) ?? '';
      let change;

      if (char == '\\')
        change = 'ESCAPE';
      else if (char == '`' && brace == '$')
        change = 'INTERPOLATION';

      if (!change) {
        if (/[''`([{]/.test(char) && (char == brace || !quoteRegexp.test(brace)))
          context.braces = char == brace && quoteRegexp.test(brace) ? context.braces.slice(0, -1) : context.braces + char;
        else if (/[)\]}]/.test(char) && !quoteRegexp.test(brace)) {
          if (brace != this.BRACE_ENDS[/** @type {keyof typeof this.BRACE_ENDS} */ (char)])
            throw new SyntaxError(`Mismatched closing brace "${char}". Expected "${this.BRACE_ENDS[/** @type {keyof typeof this.BRACE_ENDS} */ (char)] ?? ''}".`);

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
  constructor(tab, priority = undefined, parameterized = false, code = (params) => `${tab}${params ? ` ${params}` : ''}`) {
    if (!tab)
      throw new TypeError(`Invalid tab "${tab}". Tab cannot be empty.`);

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new TypeError(`Invalid tab "${tab}". Tab must be a valid JavaScript identifier.`);

    super(`@${tab}`, undefined, priority);

    this._parameterized = parameterized;
    this._code = code;

    // @ts-ignore
    this._regexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
  }

  /**
   * @private
   * @param {string} tab
   * @param {number} start
   * @return {ManaPhraseContext}
   */
  static _createContext(tab, start) {
    return {
      tab,
      start,
      index: start + tab.length,
      braces: '',
      params: '',
    };
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {ManaPhraseToken?}
   */
  engage(template, start) {
    if (!this.test(template, start))
      return null;

    const automaton = new FiniteAutomaton(
      /** @type {typeof ManaPhraseDirective} */(this.constructor)._createContext(this.tab, start),
      /** @type {typeof ManaPhraseDirective} */(this.constructor).TRANSITIONS,
      this._parameterized ? 'PARAMETER_START' : 'END',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new SyntaxError(`Unexpected end of file while parsing ${this.tab}.`);

    automaton.context.params = automaton.context.params.replace(/(^\s*\(\s*)|(\s*\)\s*$)/g, '',);

    return {
      type: 'PHRASE',
      start: template.position(automaton.context.start),
      end: template.position(automaton.context.index),
      source: template.source.slice(automaton.context.start, automaton.context.index),
      value: this._code(automaton.context.params),
      tab: this.tab,
      priority: this.priority,
    };
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {boolean}
   */
  test(template, start) {
    return this._regexp.test(template.source.slice(start));
  }
}
