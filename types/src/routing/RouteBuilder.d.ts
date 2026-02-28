/**
 * @import Router from './Router.js';
 * @import { HttpMethod, MiddlewareAssignable, RouteAction, RouteActionFunction, RouteActionTuple } from '#~/index.js';
 */
/**
 * @template {Object} [TController = *]
 */
export default class RouteBuilder<TController extends Object = any> {
    /**
     * @param {Router} router
     * @param {HttpMethod[]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     */
    constructor(router: Router, methods: HttpMethod[], signature: string, action: RouteAction<TController>);
    /**
     * @private
     * @readonly
     * @type {RouteAction<TController>}
     */
    private readonly _action;
    /**
     * @private
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @readonly
     * @type {HttpMethod[]}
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
     * @type {Router}
     */
    private readonly _router;
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly _signature;
    /**
     * @returns {void}
     */
    build(): void;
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
import type { MiddlewareAssignable } from '#~/index.js';
import type Router from './Router.js';
import type { HttpMethod } from '#~/index.js';
import type { RouteAction } from '#~/index.js';
//# sourceMappingURL=RouteBuilder.d.ts.map