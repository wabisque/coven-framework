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
     * @returns {Record<string, (boolean | number | string)?>}
     */
    readonly all(): Record<string, (boolean | number | string) | null>;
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
     * @param {string?} [value]
     * @returns {(boolean | number | string)?}
     */
    private _convert;
    /**
     * @private
     * @param  {string[]} keys
     * @returns {Record<string, (boolean | number | string)?>}
     */
    private _gather;
}
import type Application from '#core/Application.js';
//# sourceMappingURL=Environment.d.ts.map