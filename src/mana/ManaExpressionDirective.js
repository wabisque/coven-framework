/**
 * @import { FiniteAutomatonTransition, ManaDecorator, ManaDirectiveOptions, ManaExpressionContext, ManaExpressionToken, ManaToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { stringify } from '#internal/mana.js';
import { ManaDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaExpressionDirective extends ManaDirective {
  /**
   * @private
   * @readonly
   * @constant
   */
  static _TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    BODY: (context, char = '') => {
      if (!context.braces && context.cap[0] == char) {
        context.index++;
        context.end += char;

        return 'CAP';
      }

      const brace = context.braces.at(-1) ?? '';
      const general = /[([{]/.test(brace);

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

      return 'BODY';
    },
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    INTERPOLATION: (context, char = '', state = null) => {
      context.index++;
      context.body += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'BODY';
    },
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    CAP: (context, char = '') => {
      context.index++;
      context.end += context.end.length < context.cap.length ? char : '';

      if (!context.cap.startsWith(context.end)) {
        context.body += context.end;
        context.end = '';

        return 'BODY';
      }

      return context.end.length == context.cap.length ? 'END' : null;
    },
  };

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
   * @param {Pick<ManaDirectiveOptions, 'priority' | 'sanitizer' | 'mute'>} [options = {}]
   */
  constructor(tab, cap, options = {}) {
    let { priority, sanitizer, mute = false } = options;

    if (!cap)
      throw new TypeError('Cap cannot be an empty string.');

    super(tab, { cap, priority });

    this._sanitizer = sanitizer;
    this._mute = mute;
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {ReturnType<typeof this._assimulate>?}
   */
  engage(template, start) {
    if (!this.test(template, start))
      return null;

    const automaton = new FiniteAutomaton(
      {
        template,
        tab: this.tab,
        cap: this.cap,
        start,
        index: start + this.tab.length,
        braces: '',
        body: '',
        end: '',
      },
      /** @type {typeof ManaExpressionDirective} */(this.constructor)._TRANSITIONS,
      'BODY',
      ['END'],
    );

    automaton.run(template.source.slice(start + this.tab.length));

    if (!this._mute && (!automaton.done || !automaton.context.body.trim()))
      return null;

    return {
      type: 'EXPRESSION',
      source: template.source.slice(automaton.context.start, automaton.context.index),
      value: {
        code: automaton.context.body.trim(),
        sanitizer: this._sanitizer,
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

  /**
   * @abstract
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaExpressionContext>} automaton
   * @returns {ManaToken?}
   */
  _assimulate(template, automaton) {
    throw new TypeError(`${this.constructor.name} must implement the _assimulate() method.`);
  }
}
