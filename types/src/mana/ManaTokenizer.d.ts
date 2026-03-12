/**
 * @import { ManaToken } from '#~';
 * @import { ManaBlockDirective, ManaEngine } from '#mana';
 */
export default class ManaTokenizer {
    /**
     * @param {ManaEngine} engine
     * @param {string} template
     * @param {RegExp?} [breakpoint = null]
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
     * @param {boolean} [bail = false]
     */
    constructor(engine: ManaEngine, template: string, breakpoint?: RegExp | null, scope?: [directive: ManaBlockDirective, ...others: ManaBlockDirective[]], bail?: boolean);
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _bail;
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
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private readonly _engine;
    /**
     * @private
     * @type {number}
     */
    private _index;
    /**
     * @private
     * @readonly
     * @type {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]] | undefined}
     */
    private readonly _scope;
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
    /**
     * @param {ManaToken} [next]
     * @returns {void}
     */
    _converge(next?: ManaToken): void;
}
import type { ManaToken } from '#~';
import type { ManaEngine } from '#mana';
import type { ManaBlockDirective } from '#mana';
//# sourceMappingURL=ManaTokenizer.d.ts.map