/**
 * @import { EnvironmentContext, EnvironmentToken, FiniteAutomatonTransition } from '#~';
 */

import { FiniteAutomaton } from "#util";

export default class EnviromentTokenizer {
  /**
   * @readonly
   * @constant
   */
  static BRACED_PATHS = {
    ":": "BRACED_VARIABLE_DIRECTION",
    "-": "BRACED_VARIABLE_FALLBACK",
    "+": "BRACED_VARIABLE_FALLBACK",
    "}": "BRACED_VARIABLE_END",
  };

  /**
   * @readonly
   * @constant
   */
  static GENERAL_PATHS = {
    "\\": "ESCAPE",
    $: "VARIABLE",
    "": "END",
  };

  /**
   * @readonly
   * @constant
   */
  static TRANSITIONS = {
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    LITERAL: (context, char = "") => {
      context.type = "LITERAL";

      if (char in this.GENERAL_PATHS) return this._converge(context, char);

      context.value = context.source += char;
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    ESCAPE: (context, char = "") => {
      context.type = "ESCAPE";

      if (!/[$\\]/.test(char)) return this._cancel(context, char);

      return this._converge(context, char);
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    VARIABLE: (context, char = "") => {
      context.type = "VARIABLE";

      if (!/[A-Za-z_{]/.test(char)) return this._cancel(context, char);

      const braced = char == "{";

      context.source += char;
      context.value += braced ? "" : char;

      return braced ? "BRACED_VARIABLE" : "VARIABLE_NAME";
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    VARIABLE_NAME: (context, char = "") => {
      if (!/[A-Za-z_\d]/.test(char)) return this._converge(context, char);

      context.source += char;
      context.value += char;
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    BRACED_VARIABLE: (context, char = "") => {
      if (!/[A-Za-z_\s]/.test(char)) return this._cancel(context, char);

      const valid = /[A-Za-z_]/.test(char);

      context.source += char;
      context.value += valid ? char : "";

      return valid ? "BRACED_VARIABLE_NAME" : null;
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    BRACED_VARIABLE_NAME: (context, char = "") => {
      if (!/[A-Za-z_:+-}\d\s]/.test(char)) return this._cancel(context, char);

      context.source += char;
      context.value += /[A-Za-z_\d]/.test(char) ? char : "";
      context.direction =
        char == "-" ? "DEFAULT" : char == "+" ? "ALTERNATE" : null;
      context.force = char == ":";

      return /\s/.test(char)
        ? "BRACED_VARIABLE_NAME_END"
        : this.BRACED_PATHS[
            /** @type {keyof typeof this.BRACED_PATHS} */ (char)
          ];
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    BRACED_VARIABLE_NAME_END: (context, char = "") => {
      if (!/[-+:}\s]/.test(char)) return this._cancel(context, char);

      context.source += char;
      context.direction =
        char == "-" ? "DEFAULT" : char == "+" ? "ALTERNATE" : null;
      context.force = char == ":";

      return this.BRACED_PATHS[
        /** @type {keyof typeof this.BRACED_PATHS} */ (char)
      ];
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    BRACED_VARIABLE_DIRECTION: (context, char = "") => {
      if (!/[-+\s]/.test(char)) return this._cancel(context, char);

      context.source += char;
      context.direction =
        char == "-" ? "DEFAULT" : char == "+" ? "ALTERNATE" : null;

      return this.BRACED_PATHS[
        /** @type {keyof typeof this.BRACED_PATHS} */ (char)
      ];
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    BRACED_VARIABLE_FALLBACK: (context, char = "") => {
      if (!/[A-Za-z_\s]/.test(char)) return this._cancel(context, char);

      const valid = /[A-Za-z_]/.test(char);

      context.source += char;
      context.fallback = valid ? char : "";

      return valid ? "BRACED_VARIABLE_FALLBACK_NAME" : null;
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    BRACED_VARIABLE_FALLBACK_NAME: (context, char = "") => {
      if (!/[A-Za-z_}\d\s]/.test(char)) return this._cancel(context, char);

      context.source += char;
      context.fallback += /[A-Za-z_\d]/.test(char) ? char : "";

      return /\s/.test(char)
        ? "BRACED_VARIABLE_FALLBACK_END"
        : char == "}"
          ? "BRACED_VARIABLE_END"
          : null;
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    BRACED_VARIABLE_FALLBACK_END: (context, char = "") => {
      if (!/[}\s]/.test(char)) return this._cancel(context, char);

      context.source += char;

      return char == "}" ? "BRACED_VARIABLE_END" : null;
    },
    /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
    BRACED_VARIABLE_END: (context, char = "") => this._converge(context, char),
  };

  /**
   * @private
   * @readonly
   * @type {FiniteAutomaton<EnvironmentContext, string>}
   */
  _automaton;
  /**
   * @private
   * @readonly
   * @type {string}
   */
  _value;

  /**
   * @param {string} value
   */
  constructor(value) {
    this._value = value;
    this._automaton = new FiniteAutomaton(
      new.target._createContext(),
      new.target.TRANSITIONS,
      "LITERAL",
      ["END"],
    );
  }

  /**
   * @private
   * @param {EnvironmentContext} context
   * @param {string} char
   * @returns {string}
   */
  static _cancel(context, char) {
    const change =
      this.GENERAL_PATHS[/** @type {keyof typeof this.GENERAL_PATHS} */ (char)];
    const token = context.tokens.at(-1);

    if (change) {
      if (token?.type == "LITERAL")
        token.value = token.source += context.source;
      else if (context.source) {
        context.tokens.push({
          type: "LITERAL",
          source: context.source,
          value: context.source,
        });
      }

      if (change != "END") context.type = /** @type {*} */ (change);

      context.source = char;
      context.value = "";
    } else {
      context.type = "LITERAL";
      context.value = context.source += char;

      if (token?.type == "LITERAL") {
        context.value = context.source = token.source + context.source;
        context.tokens.pop();
      }
    }

    context.fallback = "";
    context.direction = null;
    context.force = false;

    return change ?? "LITERAL";
  }

  /**
   * @private
   * @param {EnvironmentContext} context
   * @param {string} char
   * @returns {string}
   */
  static _converge(context, char) {
    if (context.source) {
      /** @type {EnvironmentToken} */
      let token;

      if (context.type == "VARIABLE") {
        token = {
          type: context.type,
          source: context.source,
          value: context.value,
          fallback: context.fallback || null,
          direction: context.direction || null,
          force: context.force,
        };
      } else {
        token = {
          type: context.type,
          source: context.source,
          value: context.value,
        };
      }
      context.tokens.push(token);
    }

    const change =
      this.GENERAL_PATHS[/** @type {keyof typeof this.GENERAL_PATHS} */ (char)];

    context.source = char;
    context.value = change ? "" : char;
    context.fallback = "";
    context.direction = null;
    context.force = false;

    return change ?? "LITERAL";
  }

  /**
   * @private
   * @returns {EnvironmentContext}
   */
  static _createContext() {
    return {
      type: "LITERAL",
      value: "",
      source: "",
      fallback: "",
      direction: null,
      force: false,
      tokens: [],
    };
  }

  /**
   * @returns {EnvironmentToken[]}
   */
  tokenize() {
    if (!this._automaton.done && !this._automaton.run(this._value))
      throw new Error("Unexpected end of environment variable.");

    return this._automaton.context.tokens;
  }
}
