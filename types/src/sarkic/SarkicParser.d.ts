export default class SarkicParser {
    /**
     * @param {string} signature
     */
    constructor(signature: string);
    /**
     * @private
     * @type {SarkicParseResult | undefined}
     */
    private _result;
    /**
     * @private
     * @readonly
     * @type {SarkicTokenizer}
     */
    private readonly _tokenizer;
    /**
     * @returns {SarkicParseResult}
     */
    parse(): SarkicParseResult;
}
import type { SarkicParseResult } from '#~';
//# sourceMappingURL=SarkicParser.d.ts.map