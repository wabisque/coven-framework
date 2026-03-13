/**
 * @import { ManaToken } from '#~';
 * @import { ManaBlockDirective, ManaEngine } from '#mana';
 */
/**
 * @abstract
 */
export default class ManaDirective {
    /**
     * @readonly
     * @constant
     */
    static readonly BRACE_ENDS: {
        ")": string;
        "]": string;
        "}": string;
    };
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
     * @param {RegExp?} [breakpoint = null]
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
     * @returns {ManaToken?}
     */
    engage(engine: ManaEngine, source: string, index: number, breakpoint?: RegExp | null, scope?: [directive: ManaBlockDirective, ...others: ManaBlockDirective[]]): ManaToken | null;
    /**
     * @abstract
     * @param {string} source
     * @param {number} index
     * @returns {boolean}
     */
    test(source: string, index: number): boolean;
}
import type { ManaEngine } from '#mana';
import type { ManaBlockDirective } from '#mana';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaDirective.d.ts.map