/**
 * @template {Object} [TController = *]
 */
export default class RouteBuilder<TController extends Object = any> {
    /**
     * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     */
    constructor(methods: "*" | [method: HttpMethod, ...others: HttpMethod[]], signature: string, action: RouteAction<TController>);
    /**
     * @private
     * @readonly
     * @type {RouteAction<TController>}
     */
    private readonly _action;
    /**
     * @private
     * @readonly
     * @type {'*' | [HttpMethod, ...HttpMethod[]]}
     */
    private readonly _methods;
    /**
     * @private
     * @type {MiddlewareAssignable[] | undefined}
     */
    private _middleware;
    /**
     * @private
     * @type {string | undefined}
     */
    private _name;
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly _signature;
    /**
     * @returns {Route}
     */
    build(): Route;
    /**
     * @param  {[middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]]} middleware
     * @returns {this}
     */
    middleware(middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]): this;
    /**
     * @param {string} name
     * @returns {this}
     */
    name(name: string): this;
}
import Route from './Route.js';
import type { MiddlewareAssignable } from '#~/index.js';
import type { HttpMethod } from '#~/index.js';
import type { RouteAction } from '#~/index.js';
//# sourceMappingURL=RouteBuilder.d.ts.map