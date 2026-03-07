/**
 * @import { ManaExpressionDirectiveEngagementContext, ManaParsingToken } from '#~';
 * @import ManaEngine from '#mana/ManaEngine.js';
 */

import ManaDirective from '#mana/ManaDirective.js';
import FiniteAutomaton from '#util/FiniteAutomaton.js';
import { toString } from '#util/helpers.js';

export default class ManaExpressionDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   * @type {Readonly<Record<string, string>>}
   */
  static BRACE_ENDS = {
    ')': '(',
    ']': '[',
    '}': '{',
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
   * @type {((value: *) => string | Promise<string>) | undefined}
   */
  _sanitizer;


  /**
   * @param {`{${string}`} tab
   * @param {`${string}}`} cap
   * @param {number} [level]
   * @param {(value: *) => string | Promise<string>} [sanitizer]
   * @param {boolean} [mute = false]
   */
  constructor(tab, cap, level = undefined, sanitizer = undefined, mute = false) {
    if (!cap)
      throw new Error('Cap cannot be an empty string.');

    super(tab, cap, level);

    this._sanitizer = sanitizer;
    this._mute = mute;
  }

  /**
   * @override
   * @param {ManaEngine} compiler
   * @param {string} source
   * @param {number} index
   * @returns {ManaParsingToken?}
   */
  engage(compiler, source, index) {
    if (!this.test(source, index))
      return null;

    const input = source.slice(index);
    /** @type {FiniteAutomaton<ManaExpressionDirectiveEngagementContext>} */
    const automaton = new FiniteAutomaton(
      input.slice(this.tab.length),
      {
        index: this.tab.length,
        braces: '',
        buffer: '',
        cap: '',
      },
      {
        EXPRESSION: (context, char = '') => {
          const quoteRegexp = /['"`]/;
          const brace = context.braces.at(-1) ?? '';
          let change;

          switch (true) {
            case this.cap.startsWith(char) && !context.braces:
              change = 'CAP';
              break;
            case char == '\\':
              change = 'ESCAPE';
              break;
            case brace == '`' && char == '$':
              change = 'INTERPOLATION';
              break;
          }

          if (!change) {
            if (/['"`([{]/.test(char) && (char == brace || !quoteRegexp.test(brace)))
              context.braces = char == brace && quoteRegexp.test(brace) ? context.braces.slice(0, -1) : context.braces + char;
            else if (/[)\]}]/.test(char) && !quoteRegexp.test(brace)) {
              if (brace != ManaExpressionDirective.BRACE_ENDS[char])
                throw new Error('Unexpected closing brace.');

              context.braces = context.braces.slice(0, -1);
            }
          }

          context.index++;
          context.buffer += change == 'CAP' ? '' : char;
          context.cap = change == 'CAP' ? char : '';

          return change;
        },
        ESCAPE: (context, char = '', state = null) => {
          if (!/['"`]$/.test(context.braces))
            throw new Error('Unexpected escape character.');

          context.index++;
          context.buffer += char;

          return state;
        },
        INTERPOLATION: (context, char = '', state = null) => {
          context.index++;
          context.buffer += char;
          context.braces += char == '{' ? char : '';

          return char == '\\' ? 'ESCAPE' : state;
        },
        CAP: (context, char = '') => {
          context.index++;
          context.cap += context.cap.length < this.cap.length ? char : '';

          if (!this.cap.startsWith(context.cap)) {
            context.buffer += context.cap;
            context.cap = '';

            return 'EXPRESSION';
          }

          return context.cap.length == this.cap.length ? 'END' : null;
        },
      },
      'EXPRESSION',
      ['END']
    );

    const result = automaton.run();

    if (result.cap != this.cap)
      throw new Error('Unexpected EOF.');

    result.buffer = result.buffer.trim();

    if (!result.buffer && !this._mute)
      throw new Error('Expression cannot be empty.');

    return {
      type: 'EXPRESSION',
      source: input.slice(0, result.index),
      value: this._mute ? '' : `(${result.buffer})`,
      executable: !this._mute,
      decorators: [toString, ...this._sanitizer ? [this._sanitizer] : []],
    };
  }
}
