/**
 * @import { ManaToken, ManaTokenizerOptions } from '#~';
 * @import { ManaBlockDirective, ManaTemplate } from '#mana';
 */
export default class ManaTokenizer {
    /**
     * @param {ManaTemplate} template
     * @param {number} [start = 0]
     * @param {ManaTokenizerOptions} [options = {}]
     */
    constructor(template: ManaTemplate, start?: number, options?: ManaTokenizerOptions);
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
     * @type {number}
     */
    private _index;
    /**
     * @private
     * @readonly
     * @type {ManaBlockDirective[] | undefined}
     */
    private readonly _scope;
    /**
     * @private
     * @readonly
     * @type {ManaTemplate}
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
import type { ManaTemplate } from '#mana';
import type { ManaTokenizerOptions } from '#~';
//# sourceMappingURL=ManaTokenizer.d.ts.map