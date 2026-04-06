export default class ManaEscapeDirective extends ManaDirective {
    /**
     * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
     */
    constructor(options?: Pick<ManaDirectiveOptions, "priority">);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {number} start
     * @param {ManaTokenizerOptions} [options = {}]
     * @returns {ManaPlainToken?}
     */
    override engage(template: ManaTemplate, start: number, options?: ManaTokenizerOptions): ManaPlainToken | null;
}
import { ManaDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaTokenizerOptions } from '#~';
import type { ManaPlainToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaEscapeDirective.d.ts.map