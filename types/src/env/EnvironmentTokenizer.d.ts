export default class EnviromentTokenizer {
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, string>>}
     */
    static readonly BRACED_PATHS: Readonly<Record<string, string>>;
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, string>>}
     */
    static readonly GENERAL_PATHS: Readonly<Record<string, string>>;
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, FiniteAutomatonTransition<EnvironmentContext, string>>>}
     */
    static readonly TRANSITIONS: Readonly<Record<string, FiniteAutomatonTransition<EnvironmentContext, string>>>;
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
     * @returns {EnvironmentToken[]}
     */
    tokenize(): EnvironmentToken[];
}
import type { EnvironmentToken } from '#~';
import type { EnvironmentContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=EnvironmentTokenizer.d.ts.map