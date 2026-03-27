/**
 * @import { FiniteAutomatonTransition, ManaBlockContext, ManaBlockToken, ManaCodeSegment } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaDirective, ManaSyntaxError } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaBlockDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    TAB: (context, char = '') => {
      if (!context.labelled && !context.parameterized || char == ':' && !context.labelled || char == '(' && !context.parameterized)
        return 'BODY';

      context.index++;

      switch (char) {
        case ' ':
        case '\n':
        case '\r':
        case '\t':
          return 'TAB_END';
        case ':':
          return 'LABEL_START';
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return 'BODY';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    TAB_END: (context, char = '') => {
      if (char == ':' && !context.labelled || char == '(' && !context.parameterized) {
        context.index = context.start + context.tab.length;

        return 'BODY';
      }

      context.index++;

      switch (char) {
        case ' ':
        case '\n':
        case '\r':
        case '\t':
          return;
        case ':':
          return 'LABEL_START';
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return 'BODY';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL_START: (context, char = '') => {
      if (!/[A-Za-z_$]/.test(char))
        throw new ManaSyntaxError(context.template, context.index, 1, `Unexpected "${char}" while parsing ${context.tab}. Expected an alphabetic character.`);

      context.index++;
      context.label = char;

      return 'LABEL';
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL: (context, char = '') => {
      if (char == '(' && !context.parameterized) {
        context.index = context.template.source.slice(0, context.index).lastIndexOf(context.label) + context.label.length;

        return 'BODY';
      }

      if (/[A-Za-z_$\d]/.test(char)) {
        context.index++;
        context.label += char;

        return;
      }

      context.index++;

      switch (char) {
        case ' ':
        case '\n':
        case '\r':
        case '\t':
          return 'LABEL_END';
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return 'BODY';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL_END: (context, char = '') => {
      if (char == '(' && !context.parameterized) {
        context.index = context.template.source.slice(0, context.index).lastIndexOf(context.label) + context.label.length;

        return 'BODY';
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
          return 'BODY';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    PARAMETER: (context, char = '') => {
      const brace = /** @type {string} */ (context.braces.at(-1));
      const general = /[([{]/.test(brace);

      if (general && Object.hasOwn(this.BRACE_ENDS, char) && this.BRACE_ENDS[/** @type {keyof typeof this.BRACE_ENDS} */ (char)] != brace)
        throw new ManaSyntaxError(context.template, context.index, 1, `Unexpected "${char}" while parsing ${context.tab}.`);

      context.index++;
      context.params += char;

      if (general) {
        if (/[([{'"`]/.test(char))
          context.braces += char;
        else if (this.BRACE_ENDS[/** @type {keyof typeof this.BRACE_ENDS} */ (char)] == brace)
          context.braces = context.braces.slice(0, -1);

        if (!context.braces)
          return 'BODY';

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
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    ESCAPE: (context, char = '') => {
      context.index++;
      context.params += char;

      return 'PARAMETER';
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    INTERPOLATION: (context, char = '') => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'PARAMETER';
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    BODY: (context) => {
      const scoped = !!context.scope;
      const tokens = context.template.tokenize(context.index, context.breakpoint, context.scope ?? context.directives, scoped);

      for (const token of tokens) {
        if (!context.embedded && token.type == 'BLOCK' && token.scoped)
          context.tether.push(token);
        else
          context.body.push(token);
      }

      const first = context.body[0];
      const last = context.body.at(-1);

      if (first?.type == 'LITERAL') {
        first.value = first.value.startsWith('-') ? first.value.replace(/^-/, '').trimStart() : first.value.replace(/^[ \t]*(?:\n|\r|\r\n)?/, '');

        if (!first.value)
          context.body.shift();
      }

      if (last?.type == 'LITERAL') {
        last.value = last.value.endsWith('-') ? last.value.replace(/-$/, '').trimEnd() : last.value.replace(/(?:\n|\r|\r\n)?[ \t]*$/, '');

        if (!last.value && last != first)
          context.body.pop();
      }

      context.index += tokens.reduce((carry, token) => carry + token.source.length, 0);
      context.index += scoped ? 0 : context.cap.length;

      if (scoped || context.template.source.slice(0, context.index).endsWith(context.cap))
        return 'END';
    },
  };

  /**
   * @private
   * @param {ManaTemplate} template
   * @param {string} tab
   * @param {string} cap
   * @param {boolean} embedded
   * @param {RegExp} breakpoint
   * @param {number} start
   * @param {ManaBlockDirective[]} directives
   * @param {boolean} parameterized
   * @param {boolean} labelled
   * @param {ManaBlockDirective[]} [scope]
   * @returns {ManaBlockContext}
   */
  static _createContext(template, tab, cap, embedded, breakpoint, start, directives, parameterized, labelled, scope = undefined) {
    return {
      template,
      tab,
      cap,
      embedded,
      breakpoint,
      start,
      index: start + tab.length,
      braces: '',
      label: '',
      params: '',
      body: [],
      tether: [],
      directives,
      parameterized,
      labelled,
      scope,
    };
  }

  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _capRegexp;
  /**
   * @private
   * @readonly
   * @type {ManaBlockDirective[]}
   */
  _directives;
  /**
   * @private
   * @readonly
   * @type {boolean}
   */
  _embedded;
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
  _stripped;
  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _tabRegexp;

  /**
   * @param {string} tab
   * @param {number} [priority]
   * @param {string} [format = '{l}{h}{p}']
   * @param {boolean} [embedded = false]
   * @param {ManaBlockDirective[]} [directives = []]
   */
  constructor(tab, priority = undefined, format = '{h}{p}', embedded = false, directives = []) {
    if (!tab)
      throw new TypeError('Tab cannot be an empty string.');

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new TypeError('Tab must be a valid identifier.');

    super(`@${tab}`, `@end${tab}`, priority);

    this._validate(format);

    this._format = format;
    this._embedded = embedded;
    this._directives = directives;

    this._labelled = /l/.test(this._format);
    this._parameterized = /p/.test(this._format);
    this._stripped = /p[^}{]*\^/.test(this._format);

    // @ts-ignore
    this._tabRegexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
    // @ts-ignore
    this._capRegexp = new RegExp(`^${RegExp.escape(this.cap)}(?![A-Za-z_\d])`);
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @param {RegExp?} [breakpoint = null]
   * @param {ManaBlockDirective[]} [scope]
   * @returns {ManaBlockToken?}
   */
  engage(template, start, breakpoint = null, scope = undefined) {
    if (!this.test(template, start))
      return null;

    const ctor = /** @type {typeof ManaBlockDirective} */(this.constructor);
    const automaton = new FiniteAutomaton(
      ctor._createContext(
        template,
        this.tab,
        this.cap,
        this._embedded,
        breakpoint ?? this._capRegexp,
        start,
        this._directives,
        this._parameterized,
        this._labelled,
        scope
      ),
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
    const [headFormat = '', tailFormat = ''] = this._format.split('|');
    const head = this._extract(headFormat, automaton);
    const tail = this._extract(tailFormat, automaton);

    /** @type {ManaBlockToken} */
    const token = {
      type: 'BLOCK',
      source,
      value: { body: automaton.context.body, head, tail },
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
      },
    };

    if (automaton.context.label) {
      const offset = source.indexOf(':');
      const index = offset + source.slice(offset).indexOf(automaton.context.label);

      token.maps.label = {
        start: template.position(automaton.context.start + index),
        end: template.position(automaton.context.start + index + automaton.context.label.length - 1),
      };
    }

    if (automaton.context.params) {
      const offset = source.indexOf('(');
      const index = offset + source.slice(offset).indexOf(automaton.context.params);

      token.maps.params = {
        start: template.position(automaton.context.start + index),
        end: template.position(automaton.context.start + index + automaton.context.params.length - 1),
      };
    }

    if (automaton.context.tether.length)
      token.tether = automaton.context.tether;

    return token;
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
   * @private
   * @param {string} format
   * @param {FiniteAutomaton<ManaBlockContext>} automaton
   * @returns {ManaCodeSegment[]}
   */
  _extract(format, automaton) {
    /** @type {ManaCodeSegment[]} */
    const segments = [];
    const splits = format.replace(/(^\{)|(\}$)/g, '').split('}{');

    for (const split of splits) {
      const placeholder = split[0];

      if (placeholder == 'l' && !automaton.context.label || placeholder == 'p' && !automaton.context.params)
        continue;

      switch (placeholder) {
        case 'c':
          segments.push([placeholder, ':']);
          break;
        case 'h':
          segments.push([placeholder, split.split(':')[1] ?? this.tab.slice(1)]);
          break;
        case 'l':
          segments.push([placeholder, automaton.context.label]);
          break;
        case 'p':
          segments.push([placeholder, automaton.context.params]);
          break;
        case 't':
          segments.push(['t', split.split(':')[1]]);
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
    const segments = format.split('|').filter(Boolean);

    const regexp = /^(\{(c|h(:[A-Za-z_][A-Za-z_\d]*([ \t]+[A-Za-z_][A-Za-z_\d]*)*)?|l|p\^?|t:[A-Za-z_][A-Za-z_\d]*([ \t]+[A-Za-z_][A-Za-z_\d]*)*)\})+$/;
    const colonRegexp = /^c/;
    const check = segments.every(segment => regexp.test(segment))
      && format
        .replace(/(^[{|])|([}|]$)/g, '')
        .split(/\}\|?\{/)
        .every((split, index, array) => !array
          .some((other, otherIndex) => otherIndex != index && other[0] == split[0] && !colonRegexp.test(other)));

    if ((segments.length < 1 || segments.length > 2) && !check)
      throw new TypeError(`Invalid format "${format}".`);
  }
}
