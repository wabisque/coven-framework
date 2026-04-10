export default class ErrorHandler {
    /**
     * @param {Error} error
     * @returns {ViewResponse}
     */
    static renderAsHtml(error: Error): ViewResponse;
    /**
     * @param {Error} error
     * @returns {JsonResponse}
     */
    static renderAsJson(error: Error): JsonResponse;
    /**
     * @param {Application} app
     */
    constructor(app: Application);
    /**
     * @private
     * @readonly
     * @type {Application}
     */
    private readonly _app;
    /**
     * @private
     * @readonly
     * @type {Map<new (...args: *[]) => Error, ErrorRenderable>}
     */
    private readonly _renderables;
    /**
     * @param {Request} request
     * @param {*} error
     * @returns {Response}
     */
    handle(request: Request, error: any): Response;
    /**
     * @private
     * @param {Request} request
     * @param {*} error
     * @returns {Response}
     */
    private _render;
    /**
     * @private
     * @param {Error} error
     * @param {(new (...args: *[]) => Error)[]} abstracts
     * @returns {(new (...args: *[]) => Error)?}
     */
    private _resolve;
}
import type { Request } from '#request';
import { Response } from '#response';
import { ViewResponse } from '#response';
import { JsonResponse } from '#response';
import type { Application } from '#core';
//# sourceMappingURL=ErrorHandler.d.ts.map