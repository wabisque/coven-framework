export default class Configuration {
    /**
     * @param {Application} app
     */
    constructor(app: Application);
    /**
     * @private
     * @readonly
     * @type {Application}
     */
    private readonly _app;
    /**
     * @private
     * @readonly
     * @type {DataBag}
     */
    private readonly _bag;
    /**
     * @private
     * @type {boolean}
     */
    private _loaded;
    /**
     * @returns {Record<string, *>}
     */
    all(): Record<string, any>;
    /**
     * @param  {string[]} keys
     * @returns {Record<string, *>}
     */
    except(...keys: string[]): Record<string, any>;
    /**
     * @param {string} key
     * @param {*} [fallback]
     * @returns {*}
     */
    get(key: string, fallback?: any): any;
    /**
     * @param {string} key
     * @returns {boolean}
     */
    has(key: string): boolean;
    /**
     * @returns {Promise<void>}
     */
    load(): Promise<void>;
}
import type Application from '#core/Application.js';
//# sourceMappingURL=Configuration.d.ts.map