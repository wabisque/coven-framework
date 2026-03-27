/**
 * @import { FiniteAutomatonTransition, ManaDecorator, ManaExpressionContext, ManaExpressionToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { stringify } from '#internal/mana.js';
import { ManaDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaExpressionDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    EXPRESSION: (context, char = '') => {
      const brace = context.braces.at(-1) ?? '';
      const general = /[([{]/.test(brace);

      if (!brace && context.cap[0] == char) {
        context.index++;
        context.end += char;

        return 'CAP';
      }

      context.index++;
      context.body += char;

      if (general) {
        if (/[([{'"`]/.test(char))
          context.braces += char;
        else if (this._BRACE_ENDS[/** @type {keyof typeof this._BRACE_ENDS} */ (char)] == brace)
          context.braces = context.braces.slice(0, -1);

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
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    ESCAPE: (context, char = '', state = null) => {
      context.index++;
      context.body += char;

      return 'EXPRESSION';
    },
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    INTERPOLATION: (context, char = '', state = null) => {
      context.index++;
      context.body += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'EXPRESSION';
    },
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    CAP: (context, char = '') => {
      context.index++;
      context.end += context.end.length < context.cap.length ? char : '';

      if (!context.cap.startsWith(context.end)) {
        context.body += context.end;
        context.end = '';

        return 'EXPRESSION';
      }

      return context.end.length == context.cap.length ? 'END' : null;
    },
  };

  /**
   * @private
   * @param {ManaTemplate} template
   * @param {string} tab
   * @param {string} cap
   * @param {number} start
   * @returns {ManaExpressionContext}
   */
  static _createContext(template, tab, cap, start) {
    return {
      template,
      tab,
      cap,
      start,
      index: start + tab.length,
      braces: '',
      body: '',
      end: '',
    };
  }

  /**
   * @private
   * @readonly
   * @type {boolean}
   */
  _mute;
  /**
   * @private
   * @readonly
   * @type {ManaDecorator | undefined}
   */
  _sanitizer;

  /**
   * @param {`{${string}`} tab
   * @param {`${string}}`} cap
   * @param {number} [priority]
   * @param {ManaDecorator} [sanitizer]
   * @param {boolean} [mute = false]
   */
  constructor(tab, cap, priority = 0, sanitizer = undefined, mute = false) {
    if (!cap)
      throw new TypeError('Cap cannot be an empty string.');

    super(tab, cap, priority);

    this._sanitizer = sanitizer;
    this._mute = mute;
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {ManaExpressionToken?}
   */
  engage(template, start) {
    if (!this.test(template, start))
      return null;

    const ctor = /** @type {typeof ManaExpressionDirective} */(this.constructor);
    const automaton = new FiniteAutomaton(
      ctor._createContext(template, this.tab, this.cap, start),
      ctor.TRANSITIONS,
      'EXPRESSION',
      ['END'],
    );

    automaton.run(template.source.slice(start + this.tab.length));

    if (!automaton.done || !automaton.context.body.trim() && !this._mute)
      return null;

    return {
      type: 'EXPRESSION',
      source: template.source.slice(automaton.context.start, automaton.context.index),
      value: {
        code: automaton.context.body.trim(),
        decorators: this._mute ? [] : [stringify, ...(this._sanitizer ? [this._sanitizer] : [])],
      },
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
      mute: this._mute,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        value: {
          start: template.position(automaton.context.start + this.tab.length + automaton.context.body.length - automaton.context.body.trimStart().length),
          end: template.position(automaton.context.start + this.tab.length + automaton.context.body.trimEnd().length - 1),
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
    return this.tab == template.source.slice(start, start + this.tab.length);
  }
}
