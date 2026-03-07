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
     * @param {string} key
     * @returns {void}
     */
    _interpolate(key: string): void;
}
//# sourceMappingURL=EnvironmentParser.d.ts.map