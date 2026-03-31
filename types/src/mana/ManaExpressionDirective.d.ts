export default class ManaExpressionDirective extends ManaDirective {
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _TRANSITIONS;
    /**
     * @param {`{${string}`} tab
     * @param {`${string}}`} cap
     * @param {Pick<ManaDirectiveOptions, 'priority' | 'sanitizer' | 'mute'>} [options = {}]
     */
    constructor(tab: `{${string}`, cap: `${string}}`, options?: Pick<ManaDirectiveOptions, "priority" | "sanitizer" | "mute">);
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _mute;
    /**
     * @private
     * @readonly
     * @type {ManaDecorator | undefined}
     */
    private readonly _sanitizer;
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
     * @param {FiniteAutomaton<ManaExpressionContext>} automaton
     * @returns {ManaToken?}
     */
    _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaExpressionContext>): ManaToken | null;
}
import { ManaDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import { FiniteAutomaton } from '#util';
import type { ManaExpressionContext } from '#~';
import type { ManaToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaExpressionDirective.d.ts.map