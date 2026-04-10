/**
 * @import { FiniteAutomatonTransition, ManaChunkContext, ManaDirectiveOptions, ManaTokenizerOptions, ManaToken, ManaBlockToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaDirective, ManaSyntaxError } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaChunkDirective extends ManaDirective {
  /**
   * @private
   * @readonly
   * @constant
   */
  static _TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    TAB: (context, char = '') => {
      if (!context.labelled && !context.parameterized || char == ':' && !context.labelled || char == '(' && !context.parameterized)
        return context.raw ? 'BODY' : 'TOKENS';

      context.index++;

      if (/\s/.test(char))
        return 'TAB_END';

      switch (char) {
        case ':':
          return 'LABEL_START';
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return context.raw ? 'BODY' : 'TOKENS';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    TAB_END: (context, char = '') => {
      if (char == ':' && !context.labelled || char == '(' && !context.parameterized) {
        context.index = context.start + context.tab.length;

        return context.raw ? 'BODY' : 'TOKENS';
      }

      context.index++;

      if (/\s/.test(char))
        return;

      switch (char) {
        case ':':
          return 'LABEL_START';
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return context.raw ? 'BODY' : 'TOKENS';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    LABEL_START: (context, char = '') => {
      if (!/[A-Za-z_$]/.test(char))
        throw new ManaSyntaxError(context.template, context.index, 1, `Unexpected "${char}" while parsing ${context.tab}. Expected an alphabetic or ($) character.`);

      context.index++;
      context.label = char;

      return 'LABEL';
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    LABEL: (context, char = '') => {
      if (char == '(' && !context.parameterized) {
        context.index = context.template.source.slice(0, context.index).lastIndexOf(context.label) + context.label.length;

        return context.raw ? 'BODY' : 'TOKENS';
      }

      if (/[A-Za-z_$\d]/.test(char)) {
        context.index++;
        context.label += char;

        return;
      }

      context.index++;

      if (/\s/.test(char))
        return 'LABEL_END';

      switch (char) {
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return context.raw ? 'BODY' : 'TOKENS';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    LABEL_END: (context, char = '') => {
      if (char == '(' && !context.parameterized) {
        context.index = context.template.source.slice(0, context.index).lastIndexOf(context.label) + context.label.length;

        return context.raw ? 'BODY' : 'TOKENS';
      }

      context.index++;

      if (/\s/.test(char))
        return;

      switch (char) {
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return context.raw ? 'BODY' : 'TOKENS';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    PARAMETER: (context, char = '') => {
      const brace = context.braces.at(-1) ?? '';
      const general = /[([{]/.test(brace);

      context.index++;
      context.params += char;

      if (general) {
        if (/[([{'"`]/.test(char))
          context.braces += char;
        else if (this._BRACE_ENDS[/** @type {keyof typeof this._BRACE_ENDS} */ (char)] == brace)
          context.braces = context.braces.slice(0, -1);

        if (!context.braces)
          return context.raw ? 'BODY' : 'TOKENS';

        return;
      }

      switch (char) {
        case '\'':
        case '"':
        case '`':
          context.braces = char == brace ? context.braces.slice(0, -1) : context.braces;

          return;
        case '\\':
          return 'PARAMETER_ESCAPE';
        case '$':
          return brace == '`' ? 'PARAMETER_INTERPOLATION' : null;
        default:
          return;
      }
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    PARAMETER_ESCAPE: (context, char = '') => {
      context.index++;
      context.params += char;

      return 'PARAMETER';
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    PARAMETER_INTERPOLATION: (context, char = '') => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'PARAMETER_ESCAPE' : 'PARAMETER';
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    BODY: (context, char = '') => {
      if (!context.braces && char == context.cap[0]) {
        context.index++;
        context.end = char;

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
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    ESCAPE: (context, char = '') => {
      context.index++;
      context.body += char;

      return 'BODY';
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    INTERPOLATION: (context, char = '') => {
      context.index++;
      context.body += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'BODY';
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
    TOKENS: (context) => {
      const scoped = !context.template.uses(context.origin);
      const tokens = context.template.tokenize(context.index, {
        scope: [context.directives, ...context.scope],
        breakpoint: context.breakpoint,
        bail: scoped,
      });

      for (const token of tokens) {
        context.index += token.source.length;

        if (context.mode == 'chain' && token.type == 'BLOCK' && token.scoped)
          context.tether.push(token);
        else if (/^chain|wrap$/.test(context.mode) || token.type == 'BLOCK' && token.scoped)
          context.tokens.push(token);
      }

      context.index += scoped ? 0 : context.cap.length;

      if (scoped || context.template.source.slice(context.start, context.index).endsWith(context.cap)) {
        const firstRegexp = /^[^\S\n\r]*(\n|\r|\r\n)?/g;
        const lastRegexp = /(\n|\r|\r\n)?[^\S\n\r]*$/g;
        let first;
        let last;

        if (context.mode == 'embed') {
          first = /** @type {ManaBlockToken} */ (context.tokens[0]).value.body[0];

          if (first?.type == 'LITERAL')
            first.value = first.value.replace(firstRegexp, '');
        } else {
          first = context.tokens[0];
          last = context.tokens.at(-1);

          if (first?.type == 'LITERAL')
            first.value = first.value.replace(firstRegexp, scoped ? '$1' : '');

          if (last?.type == 'LITERAL')
            last.value = last.value.replace(lastRegexp, '');

          for (const tether of context.tether) {
            first = tether.value.body[0];

            if (first?.type == 'LITERAL')
              first.value = first.value.replace(firstRegexp, '');
          }
        }

        return 'END';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaChunkContext, string>} */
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
   * @type {RegExp}
   */
  _capRegexp;
  /**
   * @private
   * @readonly
   * @type {ManaDirective[]}
   */
  _directives;
  /**
   * @private
   * @readonly
   * @type {'chain' | 'embed' | 'wrap'}
   */
  _mode;
  /**
   * @private
   * @readonly
   * @type {ManaToken['type'][]}
   */
  _ignore;
  /**
   * @private
   * @readonly
   * @type {boolean}
   */
  _labelled;
  /**
   * @private
   * @readonly
   * @type {boolean}
   */
  _parameterized;
  /**
   * @private
   * @readonly
   * @type {boolean}
   */
  _raw;
  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _tabRegexp;

  /**
   * @param {string} tab
   * @param {ManaDirectiveOptions} [options = {}]
   */
  constructor(tab, options = {}) {
    if (new.target == ManaDirective)
      throw new TypeError('Cannot instantiate abstract class ManaDirective.');

    let { priority, format = '', raw = false, mode = 'wrap', directives = [], ignore = [] } = options;

    if (!tab)
      throw new TypeError(`Invalid tab "${tab}". Tab cannot be empty.`);

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new TypeError(`Invalid tab "${tab}". Tab must be a valid JavaScript identifier.`);

    super(`@${tab}`, { cap: `@end${tab}`, priority });

    this._validate(format);

    this._format = format;
    this._raw = raw;
    this._mode = mode;
    this._directives = directives;
    this._ignore = [...new Set(ignore)];

    this._labelled = /l/.test(this._format);
    this._parameterized = /p/.test(this._format);

    // @ts-ignore
    this._tabRegexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
    // @ts-ignore
    this._capRegexp = new RegExp(`^${RegExp.escape(this.cap)}`);
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @param {ManaTokenizerOptions} [options = {}]
   * @returns {ReturnType<typeof this._assimulate>}
   */
  engage(template, start, options = {}) {
    let { scope = [], ignore = [], breakpoint = null } = options;

    if (!this.test(template, start))
      return null;

    const automaton = new FiniteAutomaton(
      {
        origin: this,
        template,
        tab: this.tab,
        cap: this.cap,
        mode: this._mode,
        breakpoint: breakpoint ?? this._capRegexp,
        start,
        index: start + this.tab.length,
        braces: '',
        label: '',
        params: '',
        body: '',
        end: '',
        tokens: [],
        tether: [],
        directives: this._directives,
        ignore: [...new Set(this._ignore.concat(ignore))],
        parameterized: this._parameterized,
        labelled: this._labelled,
        raw: this._raw,
        scope,
      },
      /** @type {typeof ManaChunkDirective} */(this.constructor)._TRANSITIONS,
      'TAB',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `Unexpected end of file while parsing ${this.tab}.`);

    automaton.context.params = automaton.context.params.replace(/(^\(\s*)|(\s*\)$)/g, '');
    automaton.context.body = automaton.context.body.trim();

    return this._assimulate(template, automaton);
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {boolean}
   */
  test(template, start) {
    return this._tabRegexp.test(template.source.slice(start));
  }

  /**
   * @abstract
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaChunkContext>} automaton
   * @returns {ManaToken?}
   */
  // @ts-ignore
  _assimulate(template, automaton) {
    throw new TypeError(`${this.constructor.name} must implement the _assimulate() method.`);
  }

  /**
   * @param {string} format
   * @returns {void}
   * @throws {TypeError}
   */
  _validate(format) {
    const segments = format.split('|').filter(Boolean);

    const regexp = /^(\{(c|h(:[A-Za-z_][A-Za-z_\d]*([^\S\n\r]+[A-Za-z_][A-Za-z_\d]*)*)?|l|p\^?|t:[A-Za-z_][A-Za-z_\d]*([^\S\n\r]+[A-Za-z_][A-Za-z_\d]*)*)\})+$/;
    const colonRegexp = /^c/;
    const check = segments.length >= 0
      && segments.length <= 2
      && segments.every(segment => !segment || regexp.test(segment))
      && format
        .replace(/(^[{|])|([}|]$)/g, '')
        .split(/\}\|?\{/)
        .every((split, index, array) => !array
          .some((other, otherIndex) => otherIndex != index && other[0] == split[0] && !colonRegexp.test(other)));

    if (!check)
      throw new TypeError(`Invalid format "${format}".`);
  }
}
