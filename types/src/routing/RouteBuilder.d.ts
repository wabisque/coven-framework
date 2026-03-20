/**
 * @template {new (...args: *[]) => *} [TController = *]
 */
export default class RouteBuilder<TController extends new (...args: any[]) => any = any> {
    /**
     * @param {'*' | HttpMethod[]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     */
    constructor(methods: "*" | HttpMethod[], signature: string, action: RouteAction<TController>);
    /**
     * @protected
     * @readonly
     * @type {RouteAction<TController>}
     */
    protected readonly _action: RouteAction<TController>;
    /**
     * @protected
     * @readonly
     * @type {'*' | HttpMethod[]}
     */
    protected readonly _methods: "*" | HttpMethod[];
    /**
     * @protected
     * @type {MiddlewareAssignable[] | undefined}
     */
    protected _middleware: MiddlewareAssignable[] | undefined;
    /**
     * @protected
     * @type {string | undefined}
     */
    protected _name: string | undefined;
    /**
     * @protected
     * @type {number | undefined}
     */
    protected _priority: number | undefined;
    /**
     * @protected
     * @readonly
     * @type {string}
     */
    protected readonly _signature: string;
    /**
     * @returns {Route}
     */
    build(): Route;
    /**
     * @param {MiddlewareAssignable[]} middleware
     * @returns {this}
     */
    middleware(...middleware: MiddlewareAssignable[]): this;
    /**
     * @param {string} name
     * @returns {this}
     */
    name(name: string): this;
    /**
     * @param {number} priority
     * @returns {this}
     */
    priority(priority: number): this;
}
import type { RouteAction } from '#~';
import type { HttpMethod } from '#~';
import type { MiddlewareAssignable } from '#~';
import { Route } from '#routing';
//# sourceMappingURL=RouteBuilder.d.ts.map