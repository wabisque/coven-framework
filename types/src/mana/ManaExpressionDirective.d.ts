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
     * @param {ManaDirectiveOptions} [options = {}]
     */
    constructor(tab: `{${string}`, cap: `${string}}`, options?: ManaDirectiveOptions);
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _mute;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _safe;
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
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaExpressionDirective.d.ts.map