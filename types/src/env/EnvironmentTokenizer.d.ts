export default class EnviromentTokenizer {
    /**
     * @readonly
     * @constant
     */
    static readonly BRACED_PATHS: {
        ':': string;
        '-': string;
        '+': string;
        '}': string;
    };
    /**
     * @readonly
     * @constant
     */
    static readonly GENERAL_PATHS: {
        '\\': string;
        $: string;
        '': string;
    };
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        LITERAL: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        ESCAPE: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        VARIABLE: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        VARIABLE_NAME: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        BRACED_VARIABLE: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        BRACED_VARIABLE_NAME: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        BRACED_VARIABLE_NAME_END: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        BRACED_VARIABLE_DIRECTION: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        BRACED_VARIABLE_FALLBACK: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        BRACED_VARIABLE_FALLBACK_NAME: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        BRACED_VARIABLE_FALLBACK_END: FiniteAutomatonTransition<EnvironmentContext, string>;
        /** @type {FiniteAutomatonTransition<EnvironmentContext, string>} */
        BRACED_VARIABLE_END: FiniteAutomatonTransition<EnvironmentContext, string>;
    };
    /**
     * @private
     * @param {EnvironmentContext} context
     * @param {string} char
     * @returns {string}
     */
    private static _cancel;
    /**
     * @private
     * @param {EnvironmentContext} context
     * @param {string} char
     * @returns {string}
     */
    private static _converge;
    /**
     * @private
     * @returns {EnvironmentContext}
     */
    private static _createContext;
    /**
     * @param {string} value
     */
    constructor(value: string);
    /**
     * @private
     * @readonly
     * @type {FiniteAutomaton<EnvironmentContext, string>}
     */
    private readonly _automaton;
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly _value;
    /**
     * @returns {EnvironmentToken[]}
     */
    tokenize(): EnvironmentToken[];
}
import type { EnvironmentToken } from '#~';
import type { EnvironmentContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=EnvironmentTokenizer.d.ts.map