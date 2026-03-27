export default class SarkicTokenizer {
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _BRACE_ENDS;
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _GENERAL_PATHS;
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _PARAMETER_PATHS;
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _TRANSITIONS;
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
     * @private
     * @returns {SarkicContext}
     */
    private static _createContext;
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
     * @returns {SarkicToken[]}
     */
    tokenize(): SarkicToken[];
}
import type { SarkicToken } from '#~';
//# sourceMappingURL=SarkicTokenizer.d.ts.map