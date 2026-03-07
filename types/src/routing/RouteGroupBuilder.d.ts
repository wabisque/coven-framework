/**
 * @import { MiddlewareAssignable, RouteGroupCallback } from '#~';
 * @import Router from '#routing/Router.js';
 */
export default class RouteGroupBuilder {
    /**
     * @param {Router} router
     */
    constructor(router: Router);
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
     * @type {string | undefined}
     */
    private _name;
    /**
     * @private
     * @type {string | undefined}
     */
    private _prefix;
    /**
     * @private
     * @readonly
     * @type {Router}
     */
    private readonly _router;
    /**
     * @param {RouteGroupCallback} callback
     * @returns {Promise<void>}
     */
    group(callback: RouteGroupCallback): Promise<void>;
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
    /**
     * @param {string} prefix
     * @returns {this}
     */
    prefix(prefix: string): this;
}
import type { RouteGroupCallback } from '#~';
import type { MiddlewareAssignable } from '#~';
import type Router from '#routing/Router.js';
//# sourceMappingURL=RouteGroupBuilder.d.ts.map