/**
 * @import { ManaToken } from '#~';
 * @import { ManaEngine } from '#mana';
 */
export default class ManaTokenizer {
    /**
     * @param {ManaEngine} engine
     * @param {string} template
     * @param {RegExp?} [breakpoint = null]
     */
    constructor(engine: ManaEngine, template: string, breakpoint?: RegExp | null);
    /**
     * @private
     * @type {RegExp?}
     */
    private _breakpoint;
    /**
     * @private
     * @type {string}
     */
    private _buffer;
    /**
     * @private
     * @type {string}
     */
    private _char;
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private readonly _engine;
    /**
     * @private
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @type {number}
     */
    private _index;
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly _template;
    /**
     * @private
     * @readonly
     * @type {ManaToken[]}
     */
    private readonly _tokens;
    /**
     * @returns {ManaToken[]}
     */
    tokenize(): ManaToken[];
    _converge(): void;
}
import type { ManaToken } from '#~';
import type { ManaEngine } from '#mana';
//# sourceMappingURL=ManaTokenizer.d.ts.map