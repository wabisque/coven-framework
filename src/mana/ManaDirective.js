/**
 * @import { ManaToken } from '#~/index.js';
 */

import { randomBytes, randomUUID } from 'node:crypto';

import FiniteAutomaton from '#util/FiniteAutomaton.js';
import { toString } from '#util/helpers.js';

export default class ManaDirective {
  /**
   * @readonly
   * @type {string}
   */
  end;
  /**
   * @readonly
   * @type {string}
   */
  start;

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
   * @param {string} start
   * @param {string} end
   * @param {(value: *) => string | Promise<string>} [sanitizer]
   * @param {boolean} [mute = false]
   */
  constructor(start, end, sanitizer = undefined, mute = false) {
    if (!start)
      throw new Error('Start cannot be an empty string.');

    if (!end)
      throw new Error('End cannot be an empty string.');

    this.start = start;
    this.end = end;
    this._sanitizer = sanitizer;
    this._mute = mute;
  }

  /**
   * @param {string} source
   * @param {number} index
   * @returns {boolean}
   */
  matches(source, index) {
    return this.start == source.slice(index, index + this.start.length);
  }

  /**
   * @param {string} source
   * @param {number} index
   * @returns {ManaToken?}
   */
  tokenize(source, index) {
    if (!this.matches(source, index))
      return null;
    
    const input = source.slice(index);
    const automaton = new FiniteAutomaton(
      input.slice(this.start.length),
      { index: this.start.length, braces: '', output: '', end: '' },
      {
        EXPRESSION: (context, char) => {
          if (this.end.startsWith(char) && !context.braces)
            return context.index++, context.end += char, 'END';

          if (char == '\\') {
            if (!/['"`]$/.test(context.braces))
              throw new Error('Unexpected escape character.');

            return context.index++, context.end += char, 'ESCAPE';
          }

          if (context.braces.at(-1) == '`' && char == '$')
            return context.index++, context.output += char, 'INTERPOLATION';

          const brace = context.braces.at(-1) ?? ''; 
          const quoteRegexp = /['"`]/;

          if(/['"`([{]/.test(char) && (char == brace || !quoteRegexp.test(brace)))
            context.braces = char == brace && quoteRegexp.test(brace) ? context.braces.slice(0, -1) : context.braces + char;
          else if (/[)\]}]/.test(char) && !quoteRegexp.test(brace)) {
            if (brace != ({ ')': '(', ']': '[', '}': '{' })[char])
              throw new Error('Unexpected closing brace.');

            context.braces = context.braces.slice(0, -1);
          }

          context.index++, context.output += char;
        },
        ESCAPE: (context, char, state) => {
          return context.index++, context.output += char, state;
        },
        INTERPOLATION: (context, char, state) => {
          context.index++, context.output += char;

          if (char == '{')
            context.braces += char;

          return char == '\\' ? 'ESCAPE' : state;
        },
        END: (context, char) => {
          context.index++;

          if (context.end.length < this.end.length)
            context.end += char;

          if (!this.end.startsWith(context.end))
            return context.output += context.end, context.end = '', 'EXPRESSION';

          if (context.end.length == this.end.length)
            return 'DONE';
        }
      },
      'EXPRESSION',
      ['DONE']
    );

    const result = automaton.run();

    if (result.end != this.end)
      throw new Error('Unexpected EOF.');

    result.output = result.output.trim();

    if(!result.output && !this._mute)
      throw new Error('Expression cannot be empty.');

    return {
      type: 'EXPRESSION',
      source: input.slice(0, result.index),
      prefix: '$expression_dependency_scope_' + randomUUID().replace(/-/g, '_') + '_' + randomBytes(16).toString('hex'),
      value: this._mute ? '' : [`(${result.output})`, toString, ...(!!this._sanitizer ? [this._sanitizer] : [])],
    };
  }
}
