export default class Router {
    /**
     * @param {Application} app
     */
    constructor(app: Application);
    /**
     * @private
     * @readonly
     * @type {Record<string, Route>}
     */
    private readonly _aliases;
    /**
     * @private
     * @readonly
     * @type {Application}
     */
    private readonly _app;
    /**
     * @private
     * @readonly
     * @type {RouterContext}
     */
    private readonly _context;
    /**
     * @private
     * @type {Route | undefined}
     */
    private _fallback;
    /**
     * @private
     * @readonly
     * @type {Route[]}
     */
    private readonly _routes;
    /**
     * @template {Object} [TController = *]
     *
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @returns {void}
     */
    fallback<TController extends Object = any>(action: RouteAction<TController>, middleware?: MiddlewareAssignable[]): void;
    /**
     * @param {RouteGroup} group
     * @param {RouteGroupCallback} callback
     * @returns {Promise<void>}
     */
    group(group: RouteGroup, callback: RouteGroupCallback): Promise<void>;
    /**
     * @param {HttpMethod} method
     * @param {string} url
     */
    match(method: HttpMethod, url: string): RouteMatch | null;
    /**
     * @template {Object} [TController = *]
     *
     * @param {HttpMethod[]} methods
     * @param {string} signature
     * @param {RouteAction<TController>} action
     * @param {MiddlewareAssignable[]} [middleware]
     * @param {string} [name]
     * @returns {void}
     */
    register<TController extends Object = any>(methods: HttpMethod[], signature: string, action: RouteAction<TController>, middleware?: MiddlewareAssignable[], name?: string): void;
    /**
     * @private
     * @param {MiddlewareAssignable[]} [middleware]
     * @returns {MiddlewareAssignable[] | undefined}
     */
    private _sanitizeMiddleware;
    /**
     * @private
     * @param {string} [name]
     * @return {string | undefined}
     */
    private _sanitizeName;
    /**
     * @private
     * @param {string} signature
     * @return {string}
     */
    private _sanitizeSignature;
}
import type { RouteAction } from '#~/index.js';
import type { MiddlewareAssignable } from '#~/index.js';
import type { RouteGroup } from '#~/index.js';
import type { RouteGroupCallback } from '#~/index.js';
import type { HttpMethod } from '#~/index.js';
import RouteMatch from './RouteMatch.js';
import type Application from '#core/Application.js';
//# sourceMappingURL=Router.d.ts.map