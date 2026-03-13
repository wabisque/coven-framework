/**
 * @import { FiniteAutomatonTransition, ManaDecorator, ManaExpressionContext, ManaExpressionToken } from '#~';
 * @import { ManaEngine } from '#mana';
 */

import { stringify } from "#internal/mana.js";
import { ManaDirective } from "#mana";
import { FiniteAutomaton } from "#util";

export default class ManaExpressionDirective extends ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    EXPRESSION: (context, char = "") => {
      const quoteRegexp = /['"`]/;
      const brace = context.braces.at(-1) ?? "";
      let change;

      if (context.cap.startsWith(char) && !context.braces) change = "CAP";
      else if (char == "\\") change = "ESCAPE";
      else if (brace == "`" && char == "$") change = "INTERPOLATION";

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
            ManaExpressionDirective.BRACE_ENDS[
              /** @type {keyof typeof ManaExpressionDirective.BRACE_ENDS} */ (
                char
              )
            ]
          )
            throw new Error("Unexpected closing brace.");

          context.braces = context.braces.slice(0, -1);
        }
      }

      context.index++;
      context.body += change == "CAP" ? "" : char;
      context.end = change == "CAP" ? char : "";

      return change;
    },
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    ESCAPE: (context, char = "", state = null) => {
      if (!/['"`]$/.test(context.braces))
        throw new Error("Unexpected escape character.");

      context.index++;
      context.body += char;

      return state;
    },
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    INTERPOLATION: (context, char = "", state = null) => {
      context.index++;
      context.body += char;
      context.braces += char == "{" ? char : "";

      return char == "\\" ? "ESCAPE" : state;
    },
    /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
    CAP: (context, char = "") => {
      context.index++;
      context.end += context.end.length < context.cap.length ? char : "";

      if (!context.cap.startsWith(context.end)) {
        context.body += context.end;
        context.end = "";

        return "EXPRESSION";
      }

      return context.end.length == context.cap.length ? "END" : null;
    },
  };

  /**
   * @private
   * @readonly
   * @type {boolean}
   */
  _mute;
  /**
   * @private
   * @readonly
   * @type {ManaDecorator | undefined}
   */
  _sanitizer;

  /**
   * @param {`{${string}`} tab
   * @param {`${string}}`} cap
   * @param {number} [priority]
   * @param {ManaDecorator} [sanitizer]
   * @param {boolean} [mute = false]
   */
  constructor(
    tab,
    cap,
    priority = undefined,
    sanitizer = undefined,
    mute = false,
  ) {
    if (!cap) throw new Error("Cap cannot be an empty string.");

    super(tab, cap, priority);

    this._sanitizer = sanitizer;
    this._mute = mute;
  }

  /**
   * @private
   * @param {string} tab
   * @param {string} cap
   * @returns {ManaExpressionContext}
   */
  static _createContext(tab, cap) {
    return {
      tab,
      cap,
      index: tab.length,
      braces: "",
      body: "",
      end: "",
    };
  }

  /**
   * @override
   * @param {ManaEngine} engine
   * @param {string} source
   * @param {number} index
   * @returns {ManaExpressionToken?}
   */
  engage(engine, source, index) {
    if (!this.test(source, index)) return null;

    const input = source.slice(index);
    const automaton = new FiniteAutomaton(
      ManaExpressionDirective._createContext(this.tab, this.cap),
      ManaExpressionDirective.TRANSITIONS,
      "EXPRESSION",
      ["END"],
    );

    if (!automaton.run(input.slice(this.tab.length)))
      throw new Error("Unexpected EOF.");

    const context = automaton.context;

    if (!context || (!context.body && !this._mute)) return null;

    if (context.end != this.cap) throw new Error("Unexpected EOF.");

    return {
      type: "EXPRESSION",
      source: input.slice(0, context.index),
      value: this._mute
        ? null
        : {
            code: `${context.body.trim()}`,
            decorators: [
              stringify,
              ...(this._sanitizer ? [this._sanitizer] : []),
            ],
          },
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
      mute: this._mute,
    };
  }

  /**
   * @override
   * @param {string} source
   * @param {number} index
   * @returns {boolean}
   */
  test(source, index) {
    return this.tab == source.slice(index, index + this.tab.length);
  }
}
