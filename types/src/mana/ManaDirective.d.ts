/**
 * @import { ManaDirectiveOptions, ManaToken, ManaTokenizerOptions } from '#~';
 * @import { ManaTemplate } from '#mana';
 */
/**
 * @abstract
 */
export default class ManaDirective {
    /**
     * @protected
     * @readonly
     * @constant
     */
    protected static readonly _BRACE_ENDS: {
        ')': string;
        ']': string;
        '}': string;
    };
    /**
     * @abstract
     * @param {string} tab
     * @param {Pick<ManaDirectiveOptions, 'cap' | 'priority'>} [options = {}]
     */
    constructor(tab: string, options?: Pick<ManaDirectiveOptions, "cap" | "priority">);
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
     * @param {ManaTemplate} template
     * @param {number} start
     * @param {ManaTokenizerOptions} [options]
     * @returns {ManaToken?}
     */
    engage(template: ManaTemplate, start: number, options?: ManaTokenizerOptions): ManaToken | null;
    /**
     * @abstract
     * @param {ManaTemplate} template
     * @param {number} start
     * @returns {boolean}
     */
    test(template: ManaTemplate, start: number): boolean;
}
import type { ManaTemplate } from '#mana';
import type { ManaTokenizerOptions } from '#~';
import type { ManaToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaDirective.d.ts.map