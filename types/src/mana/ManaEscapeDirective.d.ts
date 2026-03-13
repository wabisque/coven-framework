export default class ManaEscapeDirective extends ManaDirective {
    /**
     * @param {string} [tab = '']
     * @param {number} [priority]
     */
    constructor(tab?: string, priority?: number);
    /**
     * @override
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {number} index
     * @returns {ManaPlainToken?}
     */
    override engage(engine: ManaEngine, source: string, index: number): ManaPlainToken | null;
}
import { ManaDirective } from "#mana";
import type { ManaEngine } from '#mana';
import type { ManaPlainToken } from '#~';
//# sourceMappingURL=ManaEscapeDirective.d.ts.map