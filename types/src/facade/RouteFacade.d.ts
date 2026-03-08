export default class RouteFacade {
    /**
     * @private
     * @readonly
     * @type {Router}
     */
    private static readonly get _router();
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} middleware
     * @returns {void}
     */
    static default<TController extends new (...args: any[]) => any = any>(action: RouteAction<TController>, middleware?: MiddlewareAssignable[]): void;
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static delete<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {RouteAction<TController>} action
     * @returns {RouteFallbackBuilder}
     */
    static fallback<TController extends new (...args: any[]) => any = any>(action: RouteAction<TController>): RouteFallbackBuilder;
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static get<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @param {Partial<RouteGroup>} group
     * @param {RouteGroupCallback} callback
     * @returns {Promise<void>}
     */
    static group(group: Partial<RouteGroup>, callback: RouteGroupCallback): Promise<void>;
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {'*' | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @returns {RouteBuilder}
     */
    static match<TController extends new (...args: any[]) => any = any>(methods: "*" | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]], signature: string, action: RouteAction<TController>): RouteBuilder;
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
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static patch<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static post<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @param  {string} prefix
     * @returns {RouteGroupBuilder}
     */
    static prefix(prefix: string): RouteGroupBuilder;
    /**
     * @param  {number} priority
     * @returns {RouteGroupBuilder}
     */
    static priority(priority: number): RouteGroupBuilder;
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @return {RouteBuilder}
     */
    static put<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {'*' | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @param {string} [name]
     * @returns {void}
     */
    static route<TController extends new (...args: any[]) => any = any>(methods: "*" | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]], signature: string, action: RouteAction<TController>, middleware?: MiddlewareAssignable[], name?: string): void;
}
import type { RouteAction } from '#~';
import type { MiddlewareAssignable } from '#~';
import { RouteBuilder } from '#routing';
import { RouteFallbackBuilder } from '#routing';
import type { RouteGroup } from '#~';
import type { RouteGroupCallback } from '#~';
import type { HttpMethod } from '#~';
import { RouteGroupBuilder } from '#routing';
//# sourceMappingURL=RouteFacade.d.ts.map