/**
 * @import { FiniteAutomatonTransition, ManaCodeSegment, ManaEngine, ManaGenerator, ManaPhraseContext, ManaPhraseToken, ManaTemplate } from '#~';
 */

import { ManaDirective, ManaSyntaxError } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaPhraseDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
    TAB: (context, char = '') => {
      if (!context.parameterized)
        return 'BODY';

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
    /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
    TAB_END: (context, char = '') => {
      if (!context.parameterized) {
        context.index = context.start + context.tab.length;

        return 'END';
      }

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
    /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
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
    /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
    ESCAPE: (context, char = '') => {
      context.index++;
      context.params += char;

      return 'PARAMETER';
    },
    /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
    INTERPOLATION: (context, char = '') => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'PARAMETER';
    },
  };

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

    this._validate(format);

    this._format = format;

    this._parameterized = /p/.test(this._format);
    this._stripped = /p[^}{]*\^/.test(this._format);

    // @ts-ignore
    this._regexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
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

    const ctor = /** @type {typeof ManaPhraseDirective} */(this.constructor);
    const automaton = new FiniteAutomaton(
      ctor._createContext(this.tab, start, this._parameterized),
      ctor.TRANSITIONS,
      'TAB',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `Unexpected end of file while parsing ${this.tab}.`);

    if (this._stripped)
      automaton.context.params = automaton.context.params.replace(/(^\()|(\)$)/g, '').trim();

    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const value = this._extract(this._format, automaton);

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
      const offset = source.indexOf('(');
      const index = offset + source.slice(offset).indexOf(automaton.context.params);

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

  /**
   * @private
   * @param {string} format
   * @param {FiniteAutomaton<ManaPhraseContext>} automaton
   * @returns {ManaCodeSegment[]}
   */
  _extract(format, automaton) {
    /** @type {ManaCodeSegment[]} */
    const segments = [];
    const splits = format.replace(/(^\{)|(\}$)/g, '').split('}{');

    for (const split of splits) {
      const placeholder = split[0];

      if (placeholder == 'p' && !automaton.context.params)
        continue;

      switch (placeholder) {
        case 'h':
          segments.push([placeholder, split.split(':')[1] ?? this.tab.slice(1)]);
          break;
        case 'p':
          segments.push([placeholder, automaton.context.params]);
          break;
      }
    }

    return segments;
  }

  /**
   * @param {string} format
   * @returns {void}
   * @throws {TypeError}
   */
  _validate(format) {
    const regexp = /^(\{(h(:[A-Za-z_][A-Za-z_\d]*)?|p\^?)\})+$/;
    const check = regexp.test(format)
      && format
        .replace(/(^\{)|(\}$)/g, '')
        .split('}{')
        .every((split, index, array) => !array
          .some((other, otherIndex) => otherIndex != index && other[0] == split[0]));

    if (!check)
      throw new TypeError(`Invalid format "${format}".`);
  }
}
