export default class SarkicTokenizer {
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, string>>}
     */
    static readonly BRACE_ENDS: Readonly<Record<string, string>>;
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, string>>}
     */
    static readonly GENERAL_PATHS: Readonly<Record<string, string>>;
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, string>>}
     */
    static readonly PARAMETER_PATHS: Readonly<Record<string, string>>;
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, FiniteAutomatonTransition<SarkicContext, string>>>}
     */
    static readonly TRANSITIONS: Readonly<Record<string, FiniteAutomatonTransition<SarkicContext, string>>>;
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
     * @type {boolean}
     */
    private _done;
    /**
     * @returns {SarkicToken[]}
     */
    tokenize(): SarkicToken[];
}
import type { SarkicToken } from '#~';
import type { SarkicContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=SarkicTokenizer.d.ts.map