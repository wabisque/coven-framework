/**
 * @import { ManaParsingToken } from '#~';
 * @import ManaEngine from '#mana/ManaEngine.js';
 */
export default class ManaTokenizer {
    /**
     * @param {ManaEngine} engine
     * @param {string} template
     */
    constructor(engine: ManaEngine, template: string);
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
     * @type {ManaParsingToken[]}
     */
    private readonly _tokens;
    /**
     * @returns {ManaParsingToken[]}
     */
    tokenize(): ManaParsingToken[];
}
import type { ManaParsingToken } from '#~';
import type ManaEngine from '#mana/ManaEngine.js';
//# sourceMappingURL=ManaTokenizer.d.ts.map