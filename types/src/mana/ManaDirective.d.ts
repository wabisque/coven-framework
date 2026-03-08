/**
 * @import { ManaToken } from '#~';
 * @import { ManaEngine } from '#mana';
 */
/**
 * @abstract
 */
export default class ManaDirective {
    /**
     * @param {string} tab
     * @param {string} [cap = '']
     * @param {number} [priority = 0]
     */
    constructor(tab: string, cap?: string, priority?: number);
    /**
     * @readonly
     * @type {string}
     */
    readonly cap: string;
    /**
     * @readonly
     * @type {number}
     */
    readonly priority: number;
    /**
     * @readonly
     * @type {string}
     */
    readonly tab: string;
    /**
     * @abstract
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {number} index
     * @returns {ManaToken?}
     */
    engage(engine: ManaEngine, source: string, index: number): ManaToken | null;
    /**
     * @param {string} source
     * @param {number} index
     * @returns {boolean}
     */
    test(source: string, index: number): boolean;
}
import type { ManaEngine } from '#mana';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaDirective.d.ts.map