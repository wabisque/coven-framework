export default class SarkicTokenizer {
    /**
     * @readonly
     * @constant
     */
    static readonly BRACE_ENDS: {
        ')': string;
        ']': string;
    };
    /**
     * @readonly
     * @constant
     */
    static readonly GENERAL_PATHS: {
        '/': string;
        '\\': string;
        '{': string;
        '': string;
    };
    /**
     * @readonly
     * @constant
     */
    static readonly PARAMETER_PATHS: {
        ':': string;
        '?': string;
        '}': string;
    };
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        LITERAL: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        SEPARATOR: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        ESCAPE: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        PARAMETER: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        PARAMETER_NAME: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        PARAMETER_NAME_END: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        PARAMETER_REGEXP: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        PARAMETER_REGEXP_VALUE: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        PARAMETER_REGEXP_END: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        PARAMETER_OPTIONAL: FiniteAutomatonTransition<SarkicContext, string>;
        /** @type {FiniteAutomatonTransition<SarkicContext, string>} */
        PARAMETER_END: FiniteAutomatonTransition<SarkicContext, string>;
    };
    /**
     * @private
     * @param {SarkicContext} context
     * @param {string} char
     * @returns {string}
     */
    private static _cancel;
    /**
     * @private
     * @param {SarkicContext} context
     * @param {string} char
     * @returns {string}
     */
    private static _converge;
    /**
     * @param {string} signature
     */
    constructor(signature: string);
    /**
     * @private
     * @readonly
     * @type {FiniteAutomaton<SarkicContext, string>}
     */
    private readonly _automaton;
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly _signature;
    /**
     * @private
     * @returns {SarkicContext}
     */
    private _createContext;
    /**
     * @returns {SarkicToken[]}
     */
    tokenize(): SarkicToken[];
}
import type { SarkicToken } from '#~';
import type { SarkicContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=SarkicTokenizer.d.ts.map