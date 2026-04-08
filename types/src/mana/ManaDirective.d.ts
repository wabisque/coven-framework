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
     * @param {ManaTemplate} _
     * @param {number} __
     * @param {ManaTokenizerOptions} [___]
     * @returns {ManaToken?}
     */
    engage(_: ManaTemplate, __: number, ___?: ManaTokenizerOptions): ManaToken | null;
    /**
     * @abstract
     * @param {ManaTemplate} _
     * @param {number} __
     * @returns {boolean}
     */
    test(_: ManaTemplate, __: number): boolean;
}
import type { ManaTemplate } from '#mana';
import type { ManaTokenizerOptions } from '#~';
import type { ManaToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaDirective.d.ts.map