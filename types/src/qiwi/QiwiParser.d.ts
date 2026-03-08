export default class QiwiParser {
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
     * @type {Record<string, string>}
     */
    private readonly _result;
    /**
     * @private
     * @readonly
     * @type {QiwiTokenizer}
     */
    private readonly _tokenizer;
    /**
     * @returns {Record<string, string>}
     */
    parse(): Record<string, string>;
}
//# sourceMappingURL=QiwiParser.d.ts.map