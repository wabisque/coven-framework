export default class RouteFacade {
    /**
     * @private
     * @readonly
     * @type {Router}
     */
    private static readonly get _router();
    /**
     * @param {RouteAction} action
     * @param {MiddlewareAssignable[]} middleware
     * @returns {void}
     */
    static default(action: RouteAction, middleware?: MiddlewareAssignable[]): void;
    /**
     * @param {string} signature
     * @param {RouteAction} action
     * @return {RouteBuilder}
     */
    static delete(signature: string, action: RouteAction): RouteBuilder;
    /**
     * @param {RouteAction} action
     * @returns {RouteFallbackBuilder}
     */
    static fallback(action: RouteAction): RouteFallbackBuilder;
    /**
     * @param {string} signature
     * @param {RouteAction} action
     * @return {RouteBuilder}
     */
    static get(signature: string, action: RouteAction): RouteBuilder;
    /**
     * @param {Partial<RouteGroup>} group
     * @param {RouteGroupCallback} callback
     * @returns {Promise<void>}
     */
    static group(group: Partial<RouteGroup>, callback: RouteGroupCallback): Promise<void>;
    /**
     * @param {HttpMethod | HttpMethod[]} methods
     * @param {string} signature
     * @param {RouteAction} action
     * @returns {RouteBuilder}
     */
    static match(methods: HttpMethod | HttpMethod[], signature: string, action: RouteAction): RouteBuilder;
    /**
     * @param  {[MiddlewareAssignable, ...MiddlewareAssignable[]]} middleware
     * @returns {RouteGroupBuilder}
     */
    static middleware(middleware_0: MiddlewareAssignable, ...middleware: MiddlewareAssignable[]): RouteGroupBuilder;
    /**
     * @param  {string} name
     * @returns {RouteGroupBuilder}
     */
    static name(name: string): RouteGroupBuilder;
    /**
     * @param {string} signature
     * @param {RouteAction} action
     * @return {RouteBuilder}
     */
    static patch(signature: string, action: RouteAction): RouteBuilder;
    /**
     * @param {string} signature
     * @param {RouteAction} action
     * @return {RouteBuilder}
     */
    static post(signature: string, action: RouteAction): RouteBuilder;
    /**
     * @param  {string} prefix
     * @returns {RouteGroupBuilder}
     */
    static prefix(prefix: string): RouteGroupBuilder;
    /**
     * @param {string} signature
     * @param {RouteAction} action
     * @return {RouteBuilder}
     */
    static put(signature: string, action: RouteAction): RouteBuilder;
    /**
     * @param {HttpMethod | HttpMethod[]} methods
     * @param {string} signature
     * @param {RouteAction} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @param {string} [name]
     * @returns {void}
     */
    static route(methods: HttpMethod | HttpMethod[], signature: string, action: RouteAction, middleware?: MiddlewareAssignable[], name?: string): void;
}
import type { RouteAction } from '#~/index.js';
import type { MiddlewareAssignable } from '#~/index.js';
import RouteBuilder from '#routing/RouteBuilder.js';
import RouteFallbackBuilder from '#routing/RouteFallbackBuilder.js';
import type { RouteGroup } from '#~/index.js';
import type { RouteGroupCallback } from '#~/index.js';
import type { HttpMethod } from '#~/index.js';
import RouteGroupBuilder from '#routing/RouteGroupBuilder.js';
//# sourceMappingURL=RouteFacade.d.ts.map