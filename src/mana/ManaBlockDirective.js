/**
 * @import { FiniteAutomatonTransition, ManaBlockContext, ManaBlockToken, ManaGenerator } from '#~';
 * @import { ManaEngine } from '#mana';
 */

import { ManaDirective } from "#mana";
import { FiniteAutomaton } from "#util";

export default class ManaBlockDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    TAB: (context, char = "") => {
      if (!/[(:\s]/.test(char)) throw new Error("Unexpected character.");

      context.index++;

      if (char == "(") {
        context.params = context.braces = char;

        return "PARAMETER";
      }

      return char == ":" ? "LABEL_START" : "TAB_END";
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    TAB_END: (context, char = "") => {
      if (!/[(\s]/.test(char))
        throw new Error("Expected opening parenthesis or whitespace.");

      context.index++;

      if (char == "(") {
        context.params = context.braces = char;

        return "PARAMETER";
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL_START: (context, char = "") => {
      if (!/[A-Za-z_$]/.test(char))
        throw new Error("Expected alphabetic character.");

      context.index++;
      context.label = char;

      return "LABEL";
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL: (context, char = "") => {
      if (!/[A-Za-z_$(\d\s]/.test(char))
        throw new Error("Unexpected character.");

      context.index++;

      if (char == "(") {
        context.params = context.braces = char;

        return "PARAMETER";
      }

      if (/\s/.test(char)) return "LABEL_END";

      context.label += char;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    LABEL_END: (context, char = "") => {
      if (!/[(\s]/.test(char))
        throw new Error("Expected opening parenthesis or whitespace.");

      context.index++;

      if (char == "(") {
        context.params = context.braces = char;

        return "PARAMETER";
      }
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    PARAMETER_START: (context, char = "") => {
      if (!/[(\s]/.test(char)) {
        console.log(context, char);
        throw new Error("Expected opening parenthesis or whitespace.");
      }

      const braced = char == "(";

      context.index++;
      context.braces += context.params = braced ? char : "";

      return braced ? "PARAMETER" : null;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    PARAMETER: (context, char = "") => {
      if (!char) throw new Error("Unexpected EOF.");

      const quoteRegexp = /['"`]/;
      const brace = context.braces.at(-1) ?? "";
      let change;

      if (context.cap.startsWith(char) && !context.braces) change = "CAP";
      else if (char == "\\") change = "ESCAPE";
      else if (char == "`" && brace == "$") change = "INTERPOLATION";

      if (!change) {
        if (
          /['"`([{]/.test(char) &&
          (char == brace || !quoteRegexp.test(brace))
        )
          context.braces =
            char == brace && quoteRegexp.test(brace)
              ? context.braces.slice(0, -1)
              : context.braces + char;
        else if (/[)\]}]/.test(char) && !quoteRegexp.test(brace)) {
          if (
            brace !=
            ManaBlockDirective.BRACE_ENDS[
              /** @type {keyof typeof ManaBlockDirective.BRACE_ENDS} */ (char)
            ]
          )
            throw new Error("Unexpected closing brace.");

          context.braces = context.braces.slice(0, -1);
        }
      }

      if (change == "CAP" && context.braces)
        throw new Error("Unexpected character.");

      context.index++;
      context.params += change == "CAP" ? "" : char;

      return context.braces ? change : "BODY";
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    ESCAPE: (context, char = "", state = null) => {
      if (!/['"`]$/.test(context.braces))
        throw new Error("Unexpected escape character.");

      context.index++;
      context.params += char;

      return state;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    INTERPOLATION: (context, char = "", state = null) => {
      context.index++;
      context.params += char;
      context.braces += char == "{" ? char : "";

      return char == "\\" ? "ESCAPE" : state;
    },
    /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
    BODY: (context, char = "") => {
      const scoped = !!context.scope;
      const tokens = context.engine.tokenize(
        context.input.slice(context.index),
        context.breakpoint,
        context.scope ?? context.directives,
        scoped,
      );

      for (const token of tokens) {
        if (context.embedded && token.type == "BLOCK" && token.scoped)
          context.body.push(token);
        else if (token.type == "BLOCK" && token.scoped)
          context.tether.push(token);
        else context.body.push(token);
      }

      const first = context.body[0];
      const last = context.body.at(-1);

      if (first?.type == "LITERAL") {
        first.value = first.value.startsWith("-")
          ? first.value.replace(/^-/, "").trimStart()
          : first.value.replace(/^[ \t]*(?:\n|\r|\r\n)?/, "");

        if (!first.value) context.body.shift();
      }

      if (last?.type == "LITERAL") {
        last.value = last.value.endsWith("-")
          ? last.value.replace(/-$/, "").trimEnd()
          : last.value.replace(/(?:\n|\r|\r\n)?[ \t]*$/, "");

        if (!last.value && last != first) context.body.pop();
      }

      context.index += tokens.reduce(
        (carry, token) => carry + token.source.length,
        0,
      );
      context.index += scoped ? 0 : context.cap.length;

      if (
        !scoped &&
        !context.input.slice(0, context.index).endsWith(context.cap)
      )
        throw new Error("Unexpected EOF.");

      return "END";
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
   * @type {[ManaBlockDirective, ...ManaBlockDirective[]] | undefined}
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
   * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [directives]
   */
  constructor(
    tab,
    priority = undefined,
    parameterized = false,
    embedded = false,
    labelled = false,
    head = (params) => `${tab}${params ? ` ${params}` : ""} {`,
    tail = () => "}",
    directives = undefined,
  ) {
    if (!tab) throw new Error("Tab cannot be an empty string.");

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new Error("Tab must be a valid identifier.");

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
   * @param {ManaEngine} engine
   * @param {string} tab
   * @param {string} cap
   * @param {boolean} embedded
   * @param {RegExp} breakpoint
   * @param {string} input
   * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [directives]
   * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
   * @returns {ManaBlockContext}
   */
  static _createContext(
    engine,
    tab,
    cap,
    embedded,
    breakpoint,
    input,
    directives,
    scope,
  ) {
    return {
      engine,
      input,
      tab,
      cap,
      embedded,
      breakpoint,
      index: tab.length,
      braces: "",
      label: "",
      params: "",
      body: [],
      tether: [],
      directives,
      scope,
    };
  }

  /**
   * @override
   * @param {ManaEngine} engine
   * @param {string} source
   * @param {number} index
   * @param {RegExp?} [breakpoint = null]
   * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
   * @returns {ManaBlockToken?}
   */
  engage(engine, source, index, breakpoint = null, scope = undefined) {
    if (!this.test(source, index)) return null;

    const input = source.slice(index);
    const automaton = new FiniteAutomaton(
      ManaBlockDirective._createContext(
        engine,
        this.tab,
        this.cap,
        this._embedded,
        breakpoint ?? this._capRegexp,
        input,
        this._directives,
        scope,
      ),
      ManaBlockDirective.TRANSITIONS,
      this._labelled ? "TAB" : this._parameterized ? "PARAMETER_START" : "BODY",
      ["END"],
    );

    while (
      !automaton.next(input[automaton.context.index]) &&
      automaton.context.index < input.length
    );

    if (!automaton.done) throw new Error("Unexpected EOF.");

    /** @type {ManaBlockToken} */
    const token = {
      type: "BLOCK",
      source: input.slice(0, automaton.context.index),
      value: {
        head:
          (automaton.context.label ? `${automaton.context.label}: ` : "") +
          this._head(automaton.context.params || null),
        body: automaton.context.body,
        tail: this._tail(automaton.context.params || null),
      },
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
    };

    if (automaton.context.tether.length)
      token.tether = /** @type {[ManaBlockToken, ...ManaBlockToken[]]} */ (
        automaton.context.tether
      );

    return token;
  }

  /**
   * @override
   * @param {string} source
   * @param {number} index
   * @returns {boolean}
   */
  test(source, index) {
    return this._tabRegexp.test(source.slice(index));
  }
}
