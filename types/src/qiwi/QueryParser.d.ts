/**
 * @import { QueryParsingToken } from '#~/index.js';
 */
export default class QueryParser {
    /**
     * @readonly
     * @type {RegExp}
     */
    static readonly INDEX_REGEXP: RegExp;
    /**
     * @param {string} query
     * @returns {Record<string, *>}
     */
    static parse(query: string): Record<string, any>;
    /**
     * @param {string} query
     */
    constructor(query: string);
    /**
     * @private
     * @type {string}
     */
    private _query;
    /**
     * @private
     * @type {Record<string, *> | undefined}
     */
    private _result;
    /**
     * @returns {Record<string, *>}
     */
    parse(): Record<string, any>;
    /**
     * @private
     * @param {Record<string, *> | *[]} scope
     * @returns {string}
     */
    private _next;
    /**
     * @private
     * @returns {QueryParsingToken[]}
     */
    private _tokenize;
}
//# sourceMappingURL=QueryParser.d.ts.map