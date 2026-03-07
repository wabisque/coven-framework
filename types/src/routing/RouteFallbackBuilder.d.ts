/**
 * @template {Object} [TController = *]
 */
export default class RouteFallbackBuilder<TController extends Object = any> {
    /**
     * @param {RouteAction<TController>} action
     */
    constructor(action: RouteAction<TController>);
    /**
     * @private
     * @readonly
     * @type {RouteAction<TController>}
     */
    private readonly _action;
    /**
     * @private
     * @type {MiddlewareAssignable[] | undefined}
     */
    private _middleware;
    /**
     * @returns {Route}
     */
    build(): Route;
    /**
     * @param  {[middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]]} middleware
     * @returns {this}
     */
    middleware(middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]): this;
}
import Route from './Route.js';
import type { MiddlewareAssignable } from '#~/index.js';
import type { RouteAction } from '#~/index.js';
//# sourceMappingURL=RouteFallbackBuilder.d.ts.map