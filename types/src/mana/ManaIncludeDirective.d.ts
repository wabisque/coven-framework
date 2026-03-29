export default class ManaIncludeDirective extends ManaDirective {
    /**
     * @private
     * @readonly
     * @constant
     */
    private static readonly _TRANSITIONS;
    /**
     * @param {ManaDirectiveOptions} [options = {}]
     */
    constructor(options?: ManaDirectiveOptions);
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
       * @returns {ManaIncludeToken?}
       */
    override engage(template: ManaTemplate, start: number): ManaIncludeToken | null;
}
import { ManaDirective } from '#mana';
import type { ManaTemplate } from '#~';
import type { ManaIncludeToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaIncludeDirective.d.ts.map