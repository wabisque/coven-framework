export default class RouteMatch {
    /**
     * @param {Route} [route]
     * @param {Record<string, string>} [params]
     */
    constructor(route?: Route, params?: Record<string, string>);
    /**
     * @readonly
     * @type {Record<string, string> | undefined}
     */
    readonly params: Record<string, string> | undefined;
    /**
     * @private
     * @type {Pipeline | undefined}
     */
    private _pipeline;
    /**
     * @private
     * @readonly
     * @type {Route | undefined}
     */
    private readonly _route;
    /**
     * @readonly
     * @type {'*' | HttpMethod[]}
     */
    readonly get methods(): "*" | HttpMethod[];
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
import type { Request } from '#request';
import { Response } from '#response';
import type { Application } from '#core';
import type { PipelinePipe } from '#~';
import type { Route } from '#routing';
//# sourceMappingURL=RouteMatch.d.ts.map