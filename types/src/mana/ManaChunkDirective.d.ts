export default class ManaChunkDirective extends ManaDirective {
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _TRANSITIONS;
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
     * @type {'chain' | 'embed' | 'wrap'}
     */
    private readonly _mode;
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
import { FiniteAutomaton } from '#util';
import type { ManaChunkContext } from '#~';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaChunkDirective.d.ts.map