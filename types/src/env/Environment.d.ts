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
     * @type {Record<string, (boolean | number | string)?>}
     */
    private readonly _cache;
    /**
     * @private
     * @type {boolean}
     */
    private _loaded;
    /**
     * @readonly
     * @type {Record<string, (boolean | number | string)?>}
     */
    readonly get all(): Record<string, (boolean | number | string) | null>;
    /**
     * @param  {[key: string, ...others: string[]]} keys
     * @returns {Record<string, (boolean | number | string)?>}
     */
    except(key: string, ...others: string[]): Record<string, (boolean | number | string) | null>;
    /**
     * @param {string} key
     * @param {(boolean | number | string)?} [fallback = null]
     * @returns {(boolean | number | string)?}
     */
    get(key: string, fallback?: (boolean | number | string) | null): (boolean | number | string) | null;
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
     * @returns {Record<string, (boolean | number | string)?>}
     */
    only(key: string, ...others: string[]): Record<string, (boolean | number | string) | null>;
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