export default class ManaBlockDirective extends ManaDirective {
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        TAB: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        TAB_END: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        LABEL_START: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        LABEL: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        LABEL_END: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        PARAMETER: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        ESCAPE: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        INTERPOLATION: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        BODY: FiniteAutomatonTransition<ManaBlockContext, string>;
    };
    /**
     * @param {string} tab
     * @param {ManaBlockDirectiveOptions} [options = {}]
     */
    constructor(tab: string, options?: ManaBlockDirectiveOptions);
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _capRegexp;
    /**
     * @private
     * @readonly
     * @type {ManaBlockDirective[]}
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
    private readonly _stripped;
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
     * @param {ManaTokenizerOptions} [options = {}]
     * @returns {ManaBlockToken?}
     */
    override engage(template: ManaTemplate, start: number, options?: ManaTokenizerOptions): ManaBlockToken | null;
    /**
     * @private
     * @param {string} format
     * @param {FiniteAutomaton<ManaBlockContext>} automaton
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
import type { ManaTemplate } from '#mana';
import type { ManaTokenizerOptions } from '#~';
import type { ManaBlockToken } from '#~';
import type { ManaBlockContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
import type { ManaBlockDirectiveOptions } from '#~';
//# sourceMappingURL=ManaBlockDirective.d.ts.map