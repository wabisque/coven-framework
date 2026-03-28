export default class ManaEscapeDirective extends ManaDirective {
    /**
     * @param {ManaEscapeDirectiveOptions} [options = {}]
     */
    constructor(options?: ManaEscapeDirectiveOptions);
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
import type { ManaEscapeDirectiveOptions } from '#~';
//# sourceMappingURL=ManaEscapeDirective.d.ts.map