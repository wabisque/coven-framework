export default class ErrorHandler {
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
     * @template {Error} [TError = *]
     *
     * @param {TError} error
     * @param {(new (...args: *[]) => TError)[]} abstracts
     * @returns {(new (...args: *[]) => TError)?}
     */
    private _resolve;
}
import type { Request } from '#core';
import type { Response } from '#response';
import { JsonResponse } from '#response';
import type { Application } from '#core';
//# sourceMappingURL=ErrorHandler.d.ts.map