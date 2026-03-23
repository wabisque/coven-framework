/**
 * @import { FiniteAutomatonTransition, ManaBlockContext, ManaBlockToken, ManaCodeSegment } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaBlockDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    TAB: (context, char = '') => {
      if (/[A-Za-z_\d]/.test(char))
        throw new Error('Unexpected character.');

      if (!/[(:\s]/.test(char) || !context.parameterized && !context.labelled) {
        context.index = context.start + context.tab.length;

        return 'BODY';
      }

      context.index++;

      switch (char) {
        case '(':
          context.params = context.braces = char;

          return context.parameterized ? 'PARAMETER' : 'BODY';
        case ':':
          return context.labelled ? 'LABEL_START' : 'BODY';
        default:
          return 'TAB_END';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    TAB_END: (context, char = '') => {
      if (!/[(:\s]/.test(char) || !context.parameterized && !context.labelled) {
        context.index = context.start + context.tab.length;

        return 'BODY';
      }

      context.index++;

      switch (char) {
        case '(':
          context.params = context.braces = char;

          return context.parameterized ? 'PARAMETER' : 'BODY';
        case ':':
          return context.labelled ? 'LABEL_START' : 'BODY';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL_START: (context, char = '') => {
      if (!/[A-Za-z_$]/.test(char))
        throw new Error('Expected alphabetic character.');

      context.index++;
      context.label = char;

      console.log({labelled: context.labelled});

      return 'LABEL';
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL: (context, char = '') => {
      if (!/[A-Za-z_$(\d\s]/.test(char))
        throw new Error('Unexpected character.');

      context.index++;

      if (char == '(') {
        if(context.parameterized) {
          context.params = context.braces = char;

          return  'PARAMETER';
        }

        context.index = context.template.source.slice(0, context.index).lastIndexOf(context.label) + context.label.length;

        return 'BODY';
      }

      if (/\s/.test(char))
        return 'LABEL_END';

      context.label += char;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL_END: (context, char = '') => {
      if (!/[(\s]/.test(char) || !context.parameterized) {
        context.index = context.template.source.slice(0, context.index).lastIndexOf(context.label) + context.label.length;

        return 'BODY';
      }

      context.index++;

      if (char == '(') {
        context.params = context.braces = char;

        return 'PARAMETER';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    PARAMETER: (context, char = '') => {
      if (!char)
        throw new Error('Unexpected EOF.');

      const quoteRegexp = /[''`]/;
      const brace = context.braces.at(-1) ?? '';
      let change;

      if (context.cap.startsWith(char) && !context.braces)
        change = 'CAP';
      else if (char == '\\')
        change = 'ESCAPE';
      else if (char == '`' && brace == '$')
        change = 'INTERPOLATION';

      if (!change) {
        if (/[''`([{]/.test(char) && (char == brace || !quoteRegexp.test(brace)))
          context.braces = char == brace && quoteRegexp.test(brace) ? context.braces.slice(0, -1) : context.braces + char;
        else if (/[)\]}]/.test(char) && !quoteRegexp.test(brace)) {
          if (brace != this.BRACE_ENDS[/** @type {keyof typeof this.BRACE_ENDS} */ (char)])
            throw new Error('Unexpected closing brace.');

          context.braces = context.braces.slice(0, -1);
        }
      }

      if (change == 'CAP' && context.braces)
        throw new Error('Unexpected character.');

      context.index++;
      context.params += change == 'CAP' ? '' : char;

      return context.braces ? change : 'BODY';
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    ESCAPE: (context, char = '', state = null) => {
      if (!/[''`]$/.test(context.braces))
        throw new Error('Unexpected escape character.');

      context.index++;
      context.params += char;

      return state;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    INTERPOLATION: (context, char = '', state = null) => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : state;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    BODY: (context) => {
      const scoped = !!context.scope;
      const tokens = context.template.tokenize(
        context.index,
        context.breakpoint,
        /** @type {ManaBlockDirective[]} */(context.scope ?? context.directives),
        scoped,
      );

      for (const token of tokens) {
        if (context.embedded && token.type == 'BLOCK' && token.scoped)
          context.body.push(token);
        else if (token.type == 'BLOCK' && token.scoped)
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

      context.previewIndex = context.index - 1;
      context.index += tokens.reduce((carry, token) => carry + token.source.length, 0);
      context.index += scoped ? 0 : context.cap.length;

      if (!scoped && !context.template.source.slice(0, context.index).endsWith(context.cap))
        throw new Error('Unexpected EOF.');

      return 'END';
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
      throw new Error('Tab cannot be an empty string.');

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new Error('Tab must be a valid identifier.');

    super(`@${tab}`, `@end${tab}`, priority);

    const formatCheck = (/^(\{(c|h(:[A-Za-z_][A-Za-z_\d]*(\s[A-Za-z_][A-Za-z_\d]*)*)?|l|p\^?|t:[A-Za-z_][A-Za-z_\d]*(\s[A-Za-z_][A-Za-z_\d]*)*)\})+\|?(\{(c|h(:[A-Za-z_][A-Za-z_\d]*(\s[A-Za-z_][A-Za-z_\d]*)*)?|l|p\^?|t:[A-Za-z_][A-Za-z_\d]*(\s[A-Za-z_][A-Za-z_\d]*)*)\})*$/.test(format)
      || /^(\{(c|h(:[A-Za-z_][A-Za-z_\d]*(\s[A-Za-z_][A-Za-z_\d]*)*)?|l|p\^?|t:[A-Za-z_][A-Za-z_\d]*(\s[A-Za-z_][A-Za-z_\d]*)*)\})*\|(\{(c|h(:[A-Za-z_][A-Za-z_\d]*(\s[A-Za-z_][A-Za-z_\d]*)*)?|l|p\^?|t:[A-Za-z_][A-Za-z_\d]*(\s[A-Za-z_][A-Za-z_\d]*)*)\})+$/.test(format))
      && format
        .replace(/(^[{|])|([}|]$)/g, '')
        .split(/\}\|?\{/)
        .every((split, index, array) => !array
          .some((other, otherIndex) => otherIndex != index && other[0] == split[0]))

    if (!formatCheck)
      throw new TypeError(`Invalid format "${format}".`);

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
      previewIndex: start,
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

    const automaton = new FiniteAutomaton(
      /** @type {typeof ManaBlockDirective} */(this.constructor)._createContext(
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
      /** @type {typeof ManaBlockDirective} */(this.constructor).TRANSITIONS,
      'TAB',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new SyntaxError(`Unexpected end of file while parsing ${this.tab}.`);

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
      value: {
        body: automaton.context.body,
        head,
        tail,
      },
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.previewIndex),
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
    return /** @type {ManaCodeSegment[]} */ (format
      .replace(/(^\{)|(\}$)/g, '')
      .split('}{')
      .map(split => {
        switch (split[0]) {
          case 'c':
            return ['c', ':'];
          case 'h':
            return ['h', split.split(':')[1] ?? this.tab.slice(1)];
          case 'l':
            return automaton.context.label ? ['l', `${automaton.context.label}:`] : undefined;
          case 'p':
            return automaton.context.params ? ['p', automaton.context.params] : undefined;
          case 't':
            return ['t', split.split(':')[1]];
        }
      })
      .filter(Boolean));
  }
}
