/**
 * @import Router from './Router.js';
 * @import { MiddlewareAssignable, RouteAction } from '#~/index.js';
 */
/**
 * @template {Object} [TController = *]
 */
export default class RouteFallbackBuilder<TController extends Object = any> {
    /**
     * @param {Router} router
     * @param {RouteAction<TController>} action
     */
    constructor(router: Router, action: RouteAction<TController>);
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
     * @type {MiddlewareAssignable[] | undefined}
     */
    private _middleware;
    /**
     * @private
     * @readonly
     * @type {Router}
     */
    private readonly _router;
    /**
     * @returns {void}
     */
    build(): void;
    /**
     * @param  {[middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]]} middleware
     * @returns {this}
     */
    middleware(middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]): this;
}
import type { MiddlewareAssignable } from '#~/index.js';
import type Router from './Router.js';
import type { RouteAction } from '#~/index.js';
//# sourceMappingURL=RouteFallbackBuilder.d.ts.map