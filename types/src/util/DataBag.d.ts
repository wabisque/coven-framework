export default class DataBag {
    /**
     * @param {Record<string, *>} [initialValues = {}]
     */
    constructor(initialValues?: Record<string, any>);
    /**
     * @private
     * @readonly
     * @type {Record<string, *>}
     */
    private readonly _values;
    /**
     * @returns {Record<string, *>}
     */
    all(): Record<string, any>;
    /**
     * @param {string[]} keys
     */
    except(...keys: string[]): Record<string, any>;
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
     * @param {Record<string, *>} record
     * @returns {void}
     */
    merge(record: Record<string, any>): void;
    /**
     * @param  {string[]} keys
     * @returns {Record<string, *>}
     */
    only(...keys: string[]): Record<string, any>;
    /**
     * @param {string} key
     * @param {*} value
     * @returns {void}
     */
    set(key: string, value: any): void;
    /**
     * @private
     * @param {string} key
     * @param {Record<string, *>} scope
     * @returns {*}
     */
    private _dig;
    /**
     * @param {string} key
     * @param {*} value
     * @param {Record<string, *>} [initialScope = this._values]
     * @returns {void}
     */
    _insert(key: string, value: any, initialScope?: Record<string, any>): void;
}
//# sourceMappingURL=DataBag.d.ts.map