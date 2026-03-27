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
     * @type {Readonly<Record<string, *>>}
     */
    readonly get all(): Readonly<Record<string, any>>;
    /**
     * @param {string[]} keys
     * @returns {Readonly<Record<string, *>>}
     */
    except(...keys: string[]): Readonly<Record<string, any>>;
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
     * @param {string[]} keys
     * @returns {Readonly<Record<string, *>>}
     */
    only(...keys: string[]): Readonly<Record<string, any>>;
}
import type { Application } from '#core';
//# sourceMappingURL=Configuration.d.ts.map