export default class EnviromentTokenizer {
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, string>>}
     */
    static readonly BRACED_TRANSITIONS: Readonly<Record<string, string>>;
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, string>>}
     */
    static readonly GENERAL_TRANSITIONS: Readonly<Record<string, string>>;
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, FiniteAutomatonTransition<EnvironmentParsingContext, string>>>}
     */
    static readonly TRANSITIONS: Readonly<Record<string, FiniteAutomatonTransition<EnvironmentParsingContext, string>>>;
    /**
     * @private
     * @param {EnvironmentParsingContext} context
     * @param {string} [char = '']
     * @returns {string}
     */
    private static _cancel;
    /**
     * @private
     * @param {EnvironmentParsingContext} context
     * @param {string} [char = '']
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
     * @type {FiniteAutomaton<EnvironmentParsingContext, string>}
     */
    private readonly _automaton;
    /**
     * @returns {EnvironmentParsingToken[]}
     */
    tokenize(): EnvironmentParsingToken[];
}
import type { EnvironmentParsingToken } from '#~';
import type { EnvironmentParsingContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=EnvironmentTokenizer.d.ts.map