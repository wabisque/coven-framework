export default class ManaChunkDirective extends ManaDirective {
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _TRANSITIONS;
    /**
     * @param {string} tab
     * @param {Pick<ManaDirectiveOptions, 'priority' | 'format' | 'raw' | 'embedded' | 'directives' | 'ignore'>} [options = {}]
     */
    constructor(tab: string, options?: Pick<ManaDirectiveOptions, "priority" | "format" | "raw" | "embedded" | "directives" | "ignore">);
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _capRegexp;
    /**
     * @private
     * @readonly
     * @type {ManaDirective[]}
     */
    private readonly _directives;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _embedded;
    /**
     * @private
     * @readonly
     * @type {ManaToken['type'][]}
     */
    private readonly _ignore;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _labelled;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _parameterized;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _raw;
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _tabRegexp;
    _format: string;
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {number} start
     * @param {Pick<ManaTokenizerOptions, 'scope' | 'ignore' | 'breakpoint'>} [options = {}]
     * @returns {ReturnType<typeof this._assimulate>}
     */
    override engage(template: ManaTemplate, start: number, options?: Pick<ManaTokenizerOptions, "scope" | "ignore" | "breakpoint">): ReturnType<typeof this._assimulate>;
    /**
     * @abstract
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaChunkContext>} automaton
     * @returns {ManaToken?}
     */
    _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaToken | null;
    /**
     * @param {string} format
     * @returns {void}
     * @throws {TypeError}
     */
    _validate(format: string): void;
}
import { ManaDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaTokenizerOptions } from '#~';
import { FiniteAutomaton } from '#util';
import type { ManaChunkContext } from '#~';
import type { ManaToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaChunkDirective.d.ts.map