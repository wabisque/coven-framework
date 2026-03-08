export default class RouteMatch {
    /**
     * @param {Route} route
     * @param {Record<string, string>} params
     */
    constructor(route: Route, params: Record<string, string>);
    /**
     * @readonly
     * @type {Readonly<Record<string, string>>}
     */
    readonly params: Readonly<Record<string, string>>;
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
     * @type {'*' | readonly [HttpMethod, ...HttpMethod[]]}
     */
    readonly get methods(): "*" | readonly [HttpMethod, ...HttpMethod[]];
    /**
     * @readonly
     * @type {string?}
     */
    readonly get name(): string | null;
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
import type { HttpMethod } from '#~';
import type Request from '#core/Request.js';
import Response from '#core/Response.js';
import type Application from '#core/Application.js';
import type { PipelinePipe } from '#~';
import type Route from '#routing/Route.js';
//# sourceMappingURL=RouteMatch.d.ts.map