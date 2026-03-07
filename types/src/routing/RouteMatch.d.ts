export default class RouteMatch {
    /**
     * @param {Route} route
     * @param {Record<string, string>} params
     */
    constructor(route: Route, params: Record<string, string>);
    /**
     * @private
     * @readonly
     * @type {Record<string, string>}
     */
    private readonly _params;
    /**
     * @private
     * @type {Pipeline | undefined}
     */
    private _pipeline;
    /**
     * @private
     * @readonly
     * @type {Route}
     */
    private readonly _route;
    /**
     * @readonly
     * @type {'*' | [HttpMethod, ...HttpMethod[]]}
     */
    readonly get methods(): "*" | [HttpMethod, ...HttpMethod[]];
    /**
     * @readonly
     * @type {string?}
     */
    readonly get name(): string | null;
    /**
     * @readonly
     * @type {Record<string, string>}
     */
    readonly get params(): Record<string, string>;
    /**
     * @readonly
     * @type {string}
     */
    readonly get signature(): string;
    /**
     * @param {Request} request
     * @returns {Promise<Response>}
     */
    execute(request: Request): Promise<Response>;
    /**
     * @param {Application} app
     * @returns {PipelinePipe<Request, Response>[]}
     */
    _fetchMiddlewarePipes(app: Application): PipelinePipe<Request, Response>[];
}
import type { HttpMethod } from '#~/index.js';
import type Request from '#core/Request.js';
import Response from '#core/Response.js';
import type Application from '#core/Application.js';
import type { PipelinePipe } from '#~/index.js';
import type Route from './Route.js';
//# sourceMappingURL=RouteMatch.d.ts.map