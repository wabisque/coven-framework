export default class ManaPhraseDirective extends ManaDirective {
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
    readonly _format: string;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _parameterized;
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _regexp;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _stripped;
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {number} start
     * @returns {ManaPhraseToken?}
     */
    override engage(template: ManaTemplate, start: number): ManaPhraseToken | null;
    /**
     * @private
     * @param {string} format
     * @param {FiniteAutomaton<ManaPhraseContext>} automaton
     * @returns {ManaCodeSegment[]}
     */
    private _extract;
    /**
     * @param {string} format
     * @returns {void}
     * @throws {TypeError}
     */
    _validate(format: string): void;
}
import { ManaDirective } from '#mana';
import type { ManaTemplate } from '#~';
import type { ManaPhraseToken } from '#~';
//# sourceMappingURL=ManaPhraseDirective.d.ts.map