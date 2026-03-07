/**
 * @import { ManaParsingToken } from '#~';
 * @import ManaEngine from '#mana/ManaEngine.js';
 */
/**
 * @abstract
 */
export default class ManaDirective {
    /**
     * @param {string} tab
     * @param {string} [cap = '']
     * @param {number} [level = 0]
     */
    constructor(tab: string, cap?: string, level?: number);
    /**
     * @readonly
     * @type {string}
     */
    readonly cap: string;
    /**
     * @readonly
     * @type {number}
     */
    readonly level: number;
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
     * @returns {ManaParsingToken?}
     */
    engage(engine: ManaEngine, source: string, index: number): ManaParsingToken | null;
    /**
     * @param {string} source
     * @param {number} index
     * @returns {boolean}
     */
    test(source: string, index: number): boolean;
}
import type ManaEngine from '#mana/ManaEngine.js';
import type { ManaParsingToken } from '#~';
//# sourceMappingURL=ManaDirective.d.ts.map