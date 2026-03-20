/**
 * @import { FiniteAutomatonTransition, ManaBlockContext, ManaBlockToken, ManaGenerator } from '#~';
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
      if (!/[(:\s]/.test(char))
        throw new Error('Unexpected character.');

      context.index++;

      if (char == '(') {
        context.params = context.braces = char;

        return 'PARAMETER';
      }

      return char == ':' ? 'LABEL_START' : 'TAB_END';
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    TAB_END: (context, char = '') => {
      if (!/[(\s]/.test(char))
        throw new Error('Expected opening parenthesis or whitespace.');

      context.index++;

      if (char == '(') {
        context.params = context.braces = char;

        return 'PARAMETER';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL_START: (context, char = '') => {
      if (!/[A-Za-z_$]/.test(char))
        throw new Error('Expected alphabetic character.');

      context.index++;
      context.label = char;

      return 'LABEL';
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL: (context, char = '') => {
      if (!/[A-Za-z_$(\d\s]/.test(char))
        throw new Error('Unexpected character.');

      context.index++;

      if (char == '(') {
        context.params = context.braces = char;

        return 'PARAMETER';
      }

      if (/\s/.test(char))
        return 'LABEL_END';

      context.label += char;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL_END: (context, char = '') => {
      if (!/[(\s]/.test(char))
        throw new Error('Expected opening parenthesis or whitespace.');

      context.index++;

      if (char == '(') {
        context.params = context.braces = char;

        return 'PARAMETER';
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    PARAMETER_START: (context, char = '') => {
      if (!/[(\s]/.test(char)) {
        console.log(context, char);

        throw new Error('Expected opening parenthesis or whitespace.');
      }

      const braced = char == '(';

      context.index++;
      context.braces += context.params = braced ? char : '';

      return braced ? 'PARAMETER' : null;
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
   * @type {ManaGenerator}
   */
  _head;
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
   * @type {RegExp}
   */
  _tabRegexp;
  /**
   * @private
   * @readonly
   * @type {ManaGenerator}
   */
  _tail;

  /**
   * @param {string} tab
   * @param {number} [priority]
   * @param {boolean} [parameterized = false]
   * @param {boolean} [embedded = false]
   * @param {boolean} [labelled = false]
   * @param {ManaGenerator} [head = params => `${tab} ${params} {`]
   * @param {ManaGenerator} [tail = () => '}']
   * @param {ManaBlockDirective[]} [directives = []]
   */
  constructor(tab, priority = undefined, parameterized = false, embedded = false, labelled = false, head = (params) => `${tab}${params ? ` ${params}` : ''} {`, tail = () => '}', directives = []) {
    if (!tab)
      throw new Error('Tab cannot be an empty string.');

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new Error('Tab must be a valid identifier.');

    super(`@${tab}`, `@end${tab}`, priority);

    this._parameterized = parameterized;
    this._embedded = embedded;
    this._labelled = labelled;
    this._head = head;
    this._tail = tail;
    this._directives = directives;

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
   * @param {ManaBlockDirective[]} [scope]
   * @returns {ManaBlockContext}
   */
  static _createContext(template, tab, cap, embedded, breakpoint, start, directives, scope = undefined) {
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
        /** @type {ManaBlockDirective[]} */(this._directives),
      scope
    ),
      /** @type {typeof ManaBlockDirective} */(this.constructor).TRANSITIONS,
      this._labelled ? 'TAB' : this._parameterized ? 'PARAMETER_START' : 'BODY',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new Error('Unexpected EOF.');

    /** @type {ManaBlockToken} */
    const token = {
      type: 'BLOCK',
      start: template.position(automaton.context.start),
      end: template.position(automaton.context.index - 1),
      source: template.source.slice(automaton.context.start, automaton.context.index),
      value: {
        head: (automaton.context.label ? `${automaton.context.label}: ` : '') + this._head(automaton.context.params || null),
        body: automaton.context.body,
        tail: this._tail(automaton.context.params || null),
      },
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
    };

    if (automaton.context.tether.length)
      token.tether = /** @type {[ManaBlockToken, ...ManaBlockToken[]]} */ (automaton.context.tether);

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
}
