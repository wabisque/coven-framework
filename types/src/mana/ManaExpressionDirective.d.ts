export default class ManaExpressionDirective extends ManaDirective {
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
        EXPRESSION: FiniteAutomatonTransition<ManaExpressionContext, string>;
        /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
        ESCAPE: FiniteAutomatonTransition<ManaExpressionContext, string>;
        /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
        INTERPOLATION: FiniteAutomatonTransition<ManaExpressionContext, string>;
        /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
        CAP: FiniteAutomatonTransition<ManaExpressionContext, string>;
    };
    /**
     * @param {`{${string}`} tab
     * @param {`${string}}`} cap
     * @param {ManaExpressionDirectiveOptions} [options]
     */
    constructor(tab: `{${string}`, cap: `${string}}`, { priority, sanitizer, mute }?: ManaExpressionDirectiveOptions);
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
     * @returns {ManaExpressionToken?}
     */
    override engage(template: ManaTemplate, start: number): ManaExpressionToken | null;
}
import { ManaDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaExpressionToken } from '#~';
import type { ManaExpressionContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
import type { ManaExpressionDirectiveOptions } from '#~';
//# sourceMappingURL=ManaExpressionDirective.d.ts.map