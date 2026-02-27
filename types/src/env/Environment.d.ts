export default class Environment {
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
     * @type {Record<string, *>}
     */
    private readonly _cache;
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
     * @param  {[string, ...string[]]} keys
     * @returns {Record<string, *>}
     */
    except(keys_0: string, ...keys: string[]): Record<string, any>;
    /**
     * @param {string} key
     * @param {*} [fallback = null]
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
     * @param {[string, ...string[]]} keys
     * @returns {Record<string, *>}
     */
    only(keys_0: string, ...keys: string[]): Record<string, any>;
    /**
     * @private
     * @param {string} key
     * @param {Record<string, string | undefined>} dictionary
     * @param {string[]} tracks
     * @returns {void}
     */
    private _insert;
}
import type Application from '#core/Application.js';
//# sourceMappingURL=Environment.d.ts.map