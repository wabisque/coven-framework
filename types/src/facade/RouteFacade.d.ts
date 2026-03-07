export default class RouteFacade {
    /**
     * @private
     * @readonly
     * @type {Router}
     */
    private static readonly get _router();
    /**
     * @template {Object} [TController = *]
     *
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} middleware
     * @returns {void}
     */
    static default<TController extends Object = any>(action: RouteAction<TController>, middleware?: MiddlewareAssignable[]): void;
    /**
     * @template {Object} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static delete<TController extends Object = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @template {Object} [TController = *]
     *
     * @param {RouteAction<TController>} action
     * @returns {RouteFallbackBuilder}
     */
    static fallback<TController extends Object = any>(action: RouteAction<TController>): RouteFallbackBuilder;
    /**
     * @template {Object} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static get<TController extends Object = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @param {Partial<RouteGroup>} group
     * @param {RouteGroupCallback} callback
     * @returns {Promise<void>}
     */
    static group(group: Partial<RouteGroup>, callback: RouteGroupCallback): Promise<void>;
    /**
     * @template {Object} [TController = *]
     *
     * @param {'*' | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @returns {RouteBuilder}
     */
    static match<TController extends Object = any>(methods: "*" | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]], signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @param  {[middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]]} middleware
     * @returns {RouteGroupBuilder}
     */
    static middleware(middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]): RouteGroupBuilder;
    /**
     * @param  {string} name
     * @returns {RouteGroupBuilder}
     */
    static name(name: string): RouteGroupBuilder;
    /**
     * @template {Object} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static patch<TController extends Object = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @template {Object} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static post<TController extends Object = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @param  {string} prefix
     * @returns {RouteGroupBuilder}
     */
    static prefix(prefix: string): RouteGroupBuilder;
    /**
     * @template {Object} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static put<TController extends Object = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @template {Object} [TController = *]
     *
     * @param {'*' | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @param {string} [name]
     * @returns {void}
     */
    static route<TController extends Object = any>(methods: "*" | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]], signature: string, action: RouteAction<TController>, middleware?: MiddlewareAssignable[], name?: string): void;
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