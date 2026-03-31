export default class ManaEscapeDirective extends ManaDirective {
    /**
     * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
     */
    constructor(options?: Pick<ManaDirectiveOptions, "priority">);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {number} start
     * @returns {ManaPlainToken?}
     */
    override engage(template: ManaTemplate, start: number): ManaPlainToken | null;
}
import { ManaDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaPlainToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaEscapeDirective.d.ts.map