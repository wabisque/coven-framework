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
     * @param {[key: string, ...others: string[]]} keys
     */
    except(key: string, ...others: string[]): Record<string, any>;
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
     * @param {[key: string, ...others: string[]]} keys
     * @returns {Record<string, *>}
     */
    only(key: string, ...others: string[]): Record<string, any>;
    /**
     * @param {string} key
     * @param {*} value
     * @returns {void}
     */
    set(key: string, value: any): void;
    /**
     * @private
     * @param {string[]} keys
     * @returns {Record<string, *>}
     */
    private _gather;
    /**
     * @private
     * @param {string} key
     * @param {Record<string, *>} scope
     * @returns {*}
     */
    private _dig;
    /**
     * @private
     * @param {string} key
     * @param {*} value
     * @param {Record<string, *>} [initialScope = this._values]
     * @returns {void}
     */
    private _insert;
}
//# sourceMappingURL=DataBag.d.ts.map