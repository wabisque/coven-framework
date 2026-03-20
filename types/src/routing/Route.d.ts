/**
 * @template {new (...args: *[]) => *} [TController = *]
 */
export default class Route<TController extends new (...args: any[]) => any = any> {
    /**
     * @param {'*' | HttpMethod[]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware = []]
     * @param {string?} [name = null]
     * @param {number} [priority = 0]
     */
    constructor(methods: "*" | HttpMethod[], signature: string, action: RouteAction<TController>, middleware?: MiddlewareAssignable[], name?: string | null, priority?: number);
    /**
     * @readonly
     * @type {RouteAction<TController>}
     */
    readonly action: RouteAction<TController>;
    /**
     * @readonly
     * @type {'*' | HttpMethod[]}
     */
    readonly methods: "*" | HttpMethod[];
    /**
     * @readonly
     * @type {MiddlewareAssignable[]}
     */
    readonly middleware: MiddlewareAssignable[];
    /**
     * @readonly
     * @type {string?}
     */
    readonly name: string | null;
    /**
     * @readonly
     * @type {number}
     */
    readonly priority: number;
    /**
     * @readonly
     * @type {string}
     */
    readonly signature: string;
    /**
     * @readonly
     * @type {number}
     */
    readonly specificity: number;
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _regexp;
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
     * @param {'*' | HttpMethod[]} methods
     * @returns {'*' | HttpMethod[]}
     */
    _sanitizeMethods(methods: "*" | HttpMethod[]): "*" | HttpMethod[];
}
import type { RouteAction } from '#~';
import type { HttpMethod } from '#~';
import type { MiddlewareAssignable } from '#~';
//# sourceMappingURL=Route.d.ts.map