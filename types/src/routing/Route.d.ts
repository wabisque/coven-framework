/**
 * @template {Object} [TController = *]
 */
export default class Route<TController extends Object = any> {
    /**
     * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware = []]
     * @param {string?} [name = null]
     */
    constructor(methods: "*" | [method: HttpMethod, ...others: HttpMethod[]], signature: string, action: RouteAction<TController>, middleware?: MiddlewareAssignable[], name?: string | null);
    /**
     * @readonly
     * @type {RouteAction<TController>}
     */
    readonly action: RouteAction<TController>;
    /**
     * @readonly
     * @type {string?}
     */
    readonly name: string | null;
    /**
     * @readonly
     * @type {string}
     */
    readonly signature: string;
    /**
     * @private
     * @readonly
     * @type {'*' | [HttpMethod, ...HttpMethod[]]}
     */
    private readonly _methods;
    /**
     * @private
     * @readonly
     * @type {MiddlewareAssignable[]}
     */
    private readonly _middleware;
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _regexp;
    /**
     * @readonly
     * @type {'*' | [HttpMethod, ...HttpMethod[]]}
     */
    readonly get methods(): "*" | [HttpMethod, ...HttpMethod[]];
    /**
     * @readonly
     * @type {MiddlewareAssignable[]}
     */
    readonly get middleware(): MiddlewareAssignable[];
    /**
     * @readonly
     * @type {RegExp}
     */
    readonly get regexp(): RegExp;
    /**
     * @param {HttpMethod} method
     * @param {string} url
     * @returns {Record<string, string>?}
     */
    matches(method: HttpMethod, url: string): Record<string, string> | null;
    /**
     * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @returns {'*' | [HttpMethod, ...HttpMethod[]]}
     */
    _sanitizeMethods(methods: "*" | [method: HttpMethod, ...others: HttpMethod[]]): "*" | [HttpMethod, ...HttpMethod[]];
}
import type { RouteAction } from '#~/index.js';
import type { HttpMethod } from '#~/index.js';
import type { MiddlewareAssignable } from '#~/index.js';
//# sourceMappingURL=Route.d.ts.map