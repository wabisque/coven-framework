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
     * @readonly
     * @type {Record<string, *>}
     */
    readonly get all(): Record<string, any>;
    /**
     * @param {[key: string, ...others: string[]]} keys
     * @returns {Record<string, *>}
     */
    except(key: string, ...others: string[]): Record<string, any>;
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
    /**
     * @param {[key: string, ...others: string[]]} keys
     * @returns {Record<string, *>}
     */
    only(key: string, ...others: string[]): Record<string, any>;
}
import type Application from '#core/Application.js';
//# sourceMappingURL=Configuration.d.ts.map