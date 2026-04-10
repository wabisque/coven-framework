export default class ManaPieceDirective extends ManaDirective {
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _TRANSITIONS;
    /**
     * @readonly
     * @type {string}
     */
    readonly format: string;
    /**
     * @readonly
     * @type {boolean}
     */
    readonly parameterized: boolean;
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _regexp;
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {number} start
     * @returns {ReturnType<typeof this._assimulate>?}
     */
    override engage(template: ManaTemplate, start: number): ReturnType<typeof this._assimulate> | null;
    /**
     * @abstract
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaPieceContext>} automaton
     * @returns {ManaToken?}
     */
    _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaToken | null;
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
import type { ManaPieceContext } from '#~';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaPieceDirective.d.ts.map