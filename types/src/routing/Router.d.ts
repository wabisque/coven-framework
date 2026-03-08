export default class Router {
    /**
     * @private
     * @readonly
     * @type {Record<string, Route>}
     */
    private readonly _aliases;
    /**
     * @private
     * @readonly
     * @type {[builder: RouteBuilder, offset: number][]}
     */
    private readonly _builders;
    /**
     * @private
     * @readonly
     * @type {RouterContext}
     */
    private readonly _context;
    /**
     * @private
     * @type {Route | undefined}
     */
    private _fallback;
    /**
     * @private
     * @type {RouteFallbackBuilder | undefined}
     */
    private _fallbackBuilder;
    /**
     * @private
     * @readonly
     * @type {Route[]}
     */
    private readonly _routes;
    /**
     * @template {Object} [TController = *]
     *
     * @overload
     * @param {RouteFallbackBuilder<TController>} builder
     * @returns {void}
     *
     * @overload
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @returns {void}
     *
     * @param {*[]} args
     * @returns {void}
     */
    fallback<TController extends Object = any>(builder: RouteFallbackBuilder<TController>): void;
    /**
     * @template {Object} [TController = *]
     *
     * @overload
     * @param {RouteFallbackBuilder<TController>} builder
     * @returns {void}
     *
     * @overload
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @returns {void}
     *
     * @param {*[]} args
     * @returns {void}
     */
    fallback<TController extends Object = any>(action: RouteAction<TController>, middleware?: MiddlewareAssignable[] | undefined): void;
    /**
     * @param {RouteGroup} group
     * @param {RouteGroupCallback} callback
     * @returns {Promise<void>}
     */
    group(group: RouteGroup, callback: RouteGroupCallback): Promise<void>;
    /**
     * @param {HttpMethod} method
     * @param {string} url
     */
    match(method: HttpMethod, url: string): RouteMatch | null;
    /**
     * @template {Object} [TController = *]
     *
     * @overload
     * @param {RouteBuilder<TController>} builder
     * @returns {void}
     *
     * @overload
     * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @param {string} [name]
     * @param {number} [priority]
     * @returns {void}
     *
     * @param {*[]} args
     * @returns {void}
     */
    register<TController extends Object = any>(builder: RouteBuilder<TController>): void;
    /**
     * @template {Object} [TController = *]
     *
     * @overload
     * @param {RouteBuilder<TController>} builder
     * @returns {void}
     *
     * @overload
     * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @param {string} [name]
     * @param {number} [priority]
     * @returns {void}
     *
     * @param {*[]} args
     * @returns {void}
     */
    register<TController extends Object = any>(methods: "*" | [method: HttpMethod, ...others: HttpMethod[]], signature: string, action: RouteAction<TController>, middleware?: MiddlewareAssignable[] | undefined, name?: string | undefined, priority?: number | undefined): void;
    _resolve(): void;
    /**
     * @private
     * @param {MiddlewareAssignable[]} [middleware]
     * @returns {MiddlewareAssignable[] | undefined}
     */
    private _sanitizeMiddleware;
    /**
     * @private
     * @param {string} [name]
     * @return {string | undefined}
     */
    private _sanitizeName;
    /**
     * @private
     * @param {string} signature
     * @return {string}
     */
    private _sanitizeSignature;
}
import { RouteFallbackBuilder } from '#routing';
import type { RouteAction } from '#~';
import type { MiddlewareAssignable } from '#~';
import type { RouteGroup } from '#~';
import type { RouteGroupCallback } from '#~';
import type { HttpMethod } from '#~';
import { RouteMatch } from '#routing';
import { RouteBuilder } from '#routing';
//# sourceMappingURL=Router.d.ts.map