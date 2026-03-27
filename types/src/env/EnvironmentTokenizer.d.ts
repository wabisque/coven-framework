export default class EnviromentTokenizer {
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _BRACED_PATHS;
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
    private static readonly _TRANSITIONS;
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
    private static _context;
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
//# sourceMappingURL=EnvironmentTokenizer.d.ts.map