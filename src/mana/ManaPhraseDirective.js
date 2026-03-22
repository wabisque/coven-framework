/**
 * @import { FiniteAutomatonTransition, ManaCodeSegment, ManaEngine, ManaGenerator, ManaPhraseContext, ManaPhraseToken, ManaTemplate } from '#~';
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
      if (/[A-Za-z_\d]/.test(char))
        throw new Error('Unexpected character.');

      if (!/[(\s]/.test(char) || !context.parameterized) {
        context.index = context.start + context.tab.length;

        return 'END';
      }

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
   * @readonly
   * @type {string}
   */
  _format;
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
   * @private
   * @readonly
   * @type {boolean}
   */
  _stripped;

  /**
   * @param {string} tab
   * @param {number} [priority]
   * @param {string} [format]
   */
  constructor(tab, priority = undefined, format = `{h}{p^}`) {
    if (!tab)
      throw new TypeError(`Invalid tab "${tab}". Tab cannot be empty.`);

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new TypeError(`Invalid tab "${tab}". Tab must be a valid JavaScript identifier.`);

    super(`@${tab}`, undefined, priority);

    const formatCheck = /^(\{(h(:[A-Za-z_][A-Za-z_\d]*)?|p\^?)\})+$/.test(format)
      && format
        .replace(/(^\{)|(\}$)/g, '')
        .split('}{')
        .every((split, index, array) => !array
          .some((other, otherIndex) => otherIndex != index && other[0] == split[0]));

    if (!formatCheck)
      throw new TypeError(`Invalid format "${format}".`);

    this._format = format;

    this._parameterized = /p/.test(this._format);
    this._stripped = /p[^}{]*\^/.test(this._format);

    // @ts-ignore
    this._regexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
  }

  /**
   * @private
   * @param {string} tab
   * @param {number} start
   * @param {boolean} parameterized
   * @return {ManaPhraseContext}
   */
  static _createContext(tab, start, parameterized) {
    return {
      tab,
      start,
      index: start + tab.length,
      braces: '',
      params: '',
      parameterized,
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
      /** @type {typeof ManaPhraseDirective} */(this.constructor)._createContext(this.tab, start, this._parameterized),
      /** @type {typeof ManaPhraseDirective} */(this.constructor).TRANSITIONS,
      'PARAMETER_START',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new SyntaxError(`Unexpected end of file while parsing ${this.tab}.`);

    if (this._stripped)
      automaton.context.params = automaton.context.params.replace(/(^\()|(\)$)/g, '').trim();

    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const value = /** @type {ManaCodeSegment[]} */ (this._format
      .replace(/(^\{)|(\}$)/g, '')
      .split('}{')
      .map(split => {
        switch (split[0]) {
          case 'h':
            return ['h', split.split(':')[1] ?? this.tab.slice(1)];
          case 'p':
            return automaton.context.params ? ['p', automaton.context.params] : null;
        }
      })
      .filter(Boolean));

    /** @type {ManaPhraseToken} */
    const token = {
      type: 'PHRASE',
      source,
      value,
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
      },
    };

    if (automaton.context.params) {
      const index = source.indexOf(automaton.context.params);

      token.maps.params = {
        start: template.position(automaton.context.start + index),
        end: template.position(automaton.context.start + index + automaton.context.params.length - 1),
      };
    }

    return token;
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
