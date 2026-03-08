/**
 * @template {new (...args: *[]) => *} [TController = *]
 */
export default class Route<TController extends new (...args: any[]) => any = any> {
    /**
     * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware = []]
     * @param {string?} [name = null]
     * @param {number} [priority = 0]
     */
    constructor(methods: "*" | [method: HttpMethod, ...others: HttpMethod[]], signature: string, action: RouteAction<TController>, middleware?: MiddlewareAssignable[], name?: string | null, priority?: number);
    /**
     * @readonly
     * @type {RouteAction<TController>}
     */
    readonly action: RouteAction<TController>;
    /**
     * @readonly
     * @type {'*' | readonly [HttpMethod, ...HttpMethod[]]}
     */
    readonly methods: "*" | readonly [HttpMethod, ...HttpMethod[]];
    /**
     * @readonly
     * @type {readonly MiddlewareAssignable[]}
     */
    readonly middleware: readonly MiddlewareAssignable[];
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
     * @type {Readonly<RegExp>}
     */
    readonly regexp: Readonly<RegExp>;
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
import type { RouteAction } from '#~';
import type { HttpMethod } from '#~';
import type { MiddlewareAssignable } from '#~';
//# sourceMappingURL=Route.d.ts.map