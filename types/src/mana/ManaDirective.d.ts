/**
 * @import { ManaToken } from '#~';
 * @import { ManaBlockDirective, ManaTemplate } from '#mana';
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
     * @param {ManaTemplate} template
     * @param {number} start
     * @param {RegExp?} [breakpoint = null]
     * @param {ManaBlockDirective[]} [scope]
     * @returns {ManaToken?}
     */
    engage(template: ManaTemplate, start: number, breakpoint?: RegExp | null, scope?: ManaBlockDirective[]): ManaToken | null;
    /**
     * @abstract
     * @param {ManaTemplate} template
     * @param {number} start
     * @returns {boolean}
     */
    test(template: ManaTemplate, start: number): boolean;
}
import type { ManaTemplate } from '#mana';
import type { ManaBlockDirective } from '#mana';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaDirective.d.ts.map