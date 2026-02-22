/**
 * @import Router from './Router.js';
 * @import { MiddlewareAssignable, RouteAction } from '#~/index.js';
 */
export default class RouteFallbackBuilder {
    /**
     * @param {Router} router
     * @param {RouteAction} action
     */
    constructor(router: Router, action: RouteAction);
    /**
     * @private
     * @readonly
     * @type {RouteAction}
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
     * @param  {MiddlewareAssignable[]} middleware
     * @returns {this}
     */
    middleware(...middleware: MiddlewareAssignable[]): this;
}
import type { MiddlewareAssignable } from '#~/index.js';
import type Router from './Router.js';
import type { RouteAction } from '#~/index.js';
//# sourceMappingURL=RouteFallbackBuilder.d.ts.map