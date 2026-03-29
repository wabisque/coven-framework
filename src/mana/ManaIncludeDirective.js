/**
 * @import { FiniteAutomatonTransition, ManaDirectiveOptions, ManaIncludeContext, ManaIncludeToken, ManaTemplate } from '#~';
 */

import { ManaDirective, ManaSyntaxError } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaIncludeDirective extends ManaDirective {
  /**
   * @private
   * @readonly
   * @constant
   */
  static _TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaIncludeContext, string>} */
    TAB: (context, char = '') => {
      context.index++;

      switch (char) {
        case ' ':
        case '\n':
        case '\r':
        case '\t':
          return 'TAB_END';
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return 'END';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaIncludeContext, string>} */
    TAB_END: (context, char = '') => {

      context.index++;

      switch (char) {
        case ' ':
        case '\n':
        case '\r':
        case '\t':
          return;
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return 'END';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaIncludeContext, string>} */
    PARAMETER: (context, char = '') => {
      const brace = /** @type {string} */ (context.braces.at(-1));
      const general = /[([{]/.test(brace);

      context.index++;
      context.params += char;

      if (general) {
        if (/[([{'"`]/.test(char))
          context.braces += char;
        else if (this._BRACE_ENDS[/** @type {keyof typeof this._BRACE_ENDS} */ (char)] == brace)
          context.braces = context.braces.slice(0, -1);

        if (!context.braces)
          return 'END';

        return;
      }

      switch (char) {
        case '\'':
        case '"':
        case '`':
          context.braces = char == brace ? context.braces.slice(0, -1) : context.braces;

          return;
        case '\\':
          return 'ESCAPE';
        case '$':
          return brace == '`' ? 'INTERPOLATION' : null;
        default:
          return;
      }
    },
    /** @type {FiniteAutomatonTransition<ManaIncludeContext, string>} */
    ESCAPE: (context, char = '') => {
      context.index++;
      context.params += char;

      return 'PARAMETER';
    },
    /** @type {FiniteAutomatonTransition<ManaIncludeContext, string>} */
    INTERPOLATION: (context, char = '') => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'PARAMETER';
    },
  };

  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _regexp;

  /**
   * @param {ManaDirectiveOptions} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('@include', { priority });

    // @ts-ignore
    this._regexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
  }

  /**
     * @override
     * @param {ManaTemplate} template
     * @param {number} start
     * @returns {ManaIncludeToken?}
     */
  engage(template, start) {
    if (!this.test(template, start))
      return null;

    const automaton = new FiniteAutomaton(
      {
        tab: this.tab,
        start,
        index: start + this.tab.length,
        braces: '',
        params: '',
      },
        /** @type {typeof ManaIncludeDirective} */(this.constructor)._TRANSITIONS,
      'TAB',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `Unexpected end of file while parsing ${this.tab}.`);

    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const offset = source.indexOf('(');
    const index = offset + source.slice(offset).indexOf(automaton.context.params);

    return {
      type: 'INCLUDE',
      source,
      value: automaton.context.params,
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        params: {
          start: template.position(automaton.context.start + index),
          end: template.position(automaton.context.start + index + automaton.context.params.length - 1),
        },
      },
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
