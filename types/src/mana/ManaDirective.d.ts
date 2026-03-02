export default class ManaDirective {
    /**
     * @param {string} start
     * @param {string} end
     */
    constructor(start: string, end: string);
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly end;
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly start;
    /**
     * @param {string} source
     * @param {number} index
     * @param {Record<*, *>} data
     * @returns {ManaDirectiveCompilationResult?}
     */
    compile(source: string, index: number, data: Record<any, any>): ManaDirectiveCompilationResult | null;
    /**
     * @param {*} value
     * @returns {string}
     */
    sanitize(value: any): string;
}
import type { ManaDirectiveCompilationResult } from '#~/index.js';
//# sourceMappingURL=ManaDirective.d.ts.map