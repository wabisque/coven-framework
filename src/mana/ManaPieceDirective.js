/**
 * @import { FiniteAutomatonTransition, ManaDirectiveOptions, ManaPieceContext, ManaToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaDirective, ManaSyntaxError } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaPieceDirective extends ManaDirective {
  /**
   * @private
   * @readonly
   * @constant
   */
  static _TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaPieceContext, string>} */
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
    /** @type {FiniteAutomatonTransition<ManaPieceContext, string>} */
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
    /** @type {FiniteAutomatonTransition<ManaPieceContext, string>} */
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
    /** @type {FiniteAutomatonTransition<ManaPieceContext, string>} */
    ESCAPE: (context, char = '') => {
      context.index++;
      context.params += char;

      return 'PARAMETER';
    },
    /** @type {FiniteAutomatonTransition<ManaPieceContext, string>} */
    INTERPOLATION: (context, char = '') => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'PARAMETER';
    },
  };

  /**
   * @readonly
   * @type {string}
   */
  format;
  /**
   * @readonly
   * @type {boolean}
   */
  parameterized;
  /**
   * @readonly
   * @type {boolean}
   */
  stripped;

  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _regexp;

  /**
   * @param {string} tab
   * @param {Pick<ManaDirectiveOptions, 'priority' | 'format'>} [options = {}]
   */
  constructor(tab, options = {}) {
    if (new.target == ManaDirective)
      throw new TypeError('Cannot instantiate abstract class ManaDirective.');

    let { priority, format = '{h}{p}' } = options;

    if (!tab)
      throw new TypeError(`Invalid tab "${tab}". Tab cannot be empty.`);

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new TypeError(`Invalid tab "${tab}". Tab must be a valid JavaScript identifier.`);

    super(`@${tab}`, { priority });

    this._validate(format);

    this.format = format;

    this.parameterized = /p/.test(this.format);
    this.stripped = /p[^}{]*\^/.test(this.format);

    // @ts-ignore
    this._regexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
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
        tab: this.tab,
        start,
        index: start + this.tab.length,
        braces: '',
        params: '',
        parameterized: this.parameterized,
      },
      /** @type {typeof ManaPieceDirective} */(this.constructor)._TRANSITIONS,
      'TAB',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `Unexpected end of file while parsing ${this.tab}.`);

    if (this.stripped)
      automaton.context.params = automaton.context.params.replace(/(^\()|(\)$)/g, '').trim();

    return this._assimulate(template, automaton);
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
   * @abstract
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaToken?}
   */
  _assimulate(template, automaton) {
    throw new TypeError(`${this.constructor.name} must implement the _assimulate() method.`);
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
