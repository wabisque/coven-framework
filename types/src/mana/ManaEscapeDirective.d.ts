export default class ManaEscapeDirective extends ManaDirective {
    /**
     * @param {string} [tab = '']
     * @param {number} [priority]
     */
    constructor(tab?: string, priority?: number);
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
//# sourceMappingURL=ManaEscapeDirective.d.ts.map