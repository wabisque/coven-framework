export default class ManaPhraseDirective extends ManaDirective {
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
        TAB: FiniteAutomatonTransition<ManaPhraseContext, string>;
        /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
        TAB_END: FiniteAutomatonTransition<ManaPhraseContext, string>;
        /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
        PARAMETER: FiniteAutomatonTransition<ManaPhraseContext, string>;
        /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
        ESCAPE: FiniteAutomatonTransition<ManaPhraseContext, string>;
        /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
        INTERPOLATION: FiniteAutomatonTransition<ManaPhraseContext, string>;
    };
    /**
     * @param {string} tab
     * @param {ManaPhraseDirectiveOptions} [options]
     */
    constructor(tab: string, { priority, format }?: ManaPhraseDirectiveOptions);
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
import type { ManaPhraseContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
import type { ManaPhraseDirectiveOptions } from '#~';
//# sourceMappingURL=ManaPhraseDirective.d.ts.map