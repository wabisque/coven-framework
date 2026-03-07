/**
 * @import ManaCompiler from './ManaCompiler.js';
 * @import { ManaParsingToken } from '#~/index.js';
 */
/**
 * @abstract
 */
export default class ManaDirective {
    /**
     *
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
     * @param {ManaCompiler} compiler
     * @param {string} source
     * @param {number} index
     * @returns {ManaParsingToken?}
     */
    engage(compiler: ManaCompiler, source: string, index: number): ManaParsingToken | null;
    /**
     * @param {string} source
     * @param {number} index
     * @returns {boolean}
     */
    test(source: string, index: number): boolean;
}
import type ManaCompiler from './ManaCompiler.js';
import type { ManaParsingToken } from '#~/index.js';
//# sourceMappingURL=ManaDirective.d.ts.map