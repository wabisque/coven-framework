export default class EnvironmentParser {
    /**
     * @param {string} source
     */
    constructor(source: string);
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
    private readonly _record;
    /**
     * @private
     * @readonly
     * @type {string[]}
     */
    private readonly _tracked;
    /**
     * @private
     * @readonly
     * @type {string[]}
     */
    private readonly _treated;
    /**
     * @returns {Record<string, string>}
     */
    parse(): Record<string, string>;
    /**
     * @private
     * @param {string} key
     * @returns {void}
     */
    private _interpolate;
}
//# sourceMappingURL=EnvironmentParser.d.ts.map