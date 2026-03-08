/**
 * @import { FiniteAutomatonTransition, QiwiContext, QiwiToken } from '#~';
 */
export default class QiwiTokenizer {
    /**
     * @param {string} query
     */
    constructor(query: string);
    /**
     * @private
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly _query;
    /**
     * @private
     * @readonly
     * @type {QiwiToken[]}
     */
    private readonly _tokens;
    /**
     * @returns {QiwiToken[]}
     */
    tokenize(): QiwiToken[];
}
import type { QiwiToken } from '#~';
//# sourceMappingURL=QiwiTokenizer.d.ts.map