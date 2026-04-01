/**
 * @import { ManaToken, ManaTokenizerOptions } from '#~';
 * @import { ManaDirective, ManaTemplate } from '#mana';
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
     * @type {RegExp | undefined}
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
     * @type {ManaToken['type'][] | undefined}
     */
    private readonly _ignore;
    /**
     * @private
     * @type {number}
     */
    private _index;
    /**
     * @private
     * @readonly
     * @type {ManaDirective[][]}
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
     * @returns {void}
     */
    _converge(): void;
}
import type { ManaToken } from '#~';
import type { ManaTemplate } from '#mana';
import type { ManaTokenizerOptions } from '#~';
//# sourceMappingURL=ManaTokenizer.d.ts.map