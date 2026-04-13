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
     * @param {'*' | HttpMethod | HttpMethod[]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @returns {RouteBuilder}
     */
    static any<TController extends new (...args: any[]) => any = any>(methods: "*" | HttpMethod | HttpMethod[], signature: string, action: RouteAction<TController>): RouteBuilder;
    /**
     * @template {new (...args: *[]) => *} [TController = *]
     *
     * @param {RouteAction<TController>} action
     * @param {RouteOptions} [options]
     * @returns {void}
     */
    static default<TController extends new (...args: any[]) => any = any>(action: RouteAction<TController>, options?: RouteOptions): void;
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
     * @overload
     * @param {RouteGroupCallback} callback
     * @returns {void}
     *
     * @overload
     * @param {Partial<RouteGroup>} group
     * @param {RouteGroupCallback} callback
     * @returns {void}
     *
     * @param {[RouteGroupCallback | Partial<RouteGroup>, _?: RouteGroupCallback]} args
     * @returns {void}
     */
    static group(callback: RouteGroupCallback): void;
    /**
     * @overload
     * @param {RouteGroupCallback} callback
     * @returns {void}
     *
     * @overload
     * @param {Partial<RouteGroup>} group
     * @param {RouteGroupCallback} callback
     * @returns {void}
     *
     * @param {[RouteGroupCallback | Partial<RouteGroup>, _?: RouteGroupCallback]} args
     * @returns {void}
     */
    static group(group: Partial<RouteGroup>, callback: RouteGroupCallback): void;
    /**
     * @param  {MiddlewareAssignable[]} middleware
     * @returns {RouteGroupBuilder}
     */
    static middleware(...middleware: MiddlewareAssignable[]): RouteGroupBuilder;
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
     * @param {string} prefix
     * @returns {RouteGroupBuilder}
     */
    static prefix(prefix: string): RouteGroupBuilder;
    /**
     * @param {number} priority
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
     * @param {'*' | HttpMethod | HttpMethod[]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {RouteOptions} [options]
     * @returns {void}
     */
    static route<TController extends new (...args: any[]) => any = any>(methods: "*" | HttpMethod | HttpMethod[], signature: string, action: RouteAction<TController>, options?: RouteOptions): void;
}
import type { HttpMethod } from '#~';
import type { RouteAction } from '#~';
import { RouteBuilder } from '#routing';
import type { RouteOptions } from '#~';
import { RouteFallbackBuilder } from '#routing';
import type { RouteGroupCallback } from '#~';
import type { RouteGroup } from '#~';
import type { MiddlewareAssignable } from '#~';
import { RouteGroupBuilder } from '#routing';
//# sourceMappingURL=RouteFacade.d.ts.map