/**
 * @import ManaCompiler from './ManaCompiler.js';
 * @import { ManaParsingToken } from '#~/index.js';
 */

import ManaDirective from './ManaDirective.js';
import FiniteAutomaton from '#util/FiniteAutomaton.js';
import { manaUniquePrefix, toString } from '#util/helpers.js';

export default class ManaExpressionDirective extends ManaDirective {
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
   * @param {ManaCompiler} compiler
   * @param {string} source
   * @param {number} index
   * @returns {ManaParsingToken?}
   */
  engage(compiler, source, index) {
    if (!this.test(source, index))
      return null;

    const input = source.slice(index);
    const automaton = new FiniteAutomaton(
      input.slice(this.tab.length),
      { index: this.tab.length, braces: '', buffer: '', end: '' },
      {
        EXPRESSION: (context, char = '') => {
          if (this.cap.startsWith(char) && !context.braces)
            return context.index++, context.end += char, 'END';

          if (char == '\\') {
            if (!/['"`]$/.test(context.braces))
              throw new Error('Unexpected escape character.');

            return context.index++, context.end += char, 'ESCAPE';
          }

          if (context.braces.at(-1) == '`' && char == '$')
            return context.index++, context.buffer += char, 'INTERPOLATION';

          const brace = context.braces.at(-1) ?? '';
          const quoteRegexp = /['"`]/;

          if (/['"`([{]/.test(char) && (char == brace || !quoteRegexp.test(brace)))
            context.braces = char == brace && quoteRegexp.test(brace) ? context.braces.slice(0, -1) : context.braces + char;
          else if (/[)\]}]/.test(char) && !quoteRegexp.test(brace)) {
            if (brace != { ')': '(', ']': '[', '}': '{' }[char])
              throw new Error('Unexpected closing brace.');

            context.braces = context.braces.slice(0, -1);
          }

          context.index++, context.buffer += char;
        },
        ESCAPE: (context, char = '', state = null) => {
          return context.index++, context.buffer += char, state;
        },
        INTERPOLATION: (context, char = '', state = null) => {
          context.index++, context.buffer += char;

          if (char == '{')
            context.braces += char;

          return char == '\\' ? 'ESCAPE' : state;
        },
        END: (context, char = '') => {
          context.index++;

          if (context.end.length < this.cap.length)
            context.end += char;

          if (!this.cap.startsWith(context.end))
            return context.buffer += context.end, context.end = '', 'EXPRESSION';

          if (context.end.length == this.cap.length)
            return 'DONE';
        }
      },
      'EXPRESSION',
      ['DONE']
    );

    const result = automaton.run();

    if (result.end != this.cap)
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
