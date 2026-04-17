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
     * @param {*} error
     * @param {Request} request
     * @returns {Response}
     */
    handle(error: any, request: Request): Response;
    /**
     * @template {new (...args: *[]) => Error} [TAbstract=*]
     * @template {InstanceType<TAbstract>} [TError=InstanceType<TAbstract>]
     *
     * @param {TAbstract} abstract
     * @param {ErrorRenderable<TError>} renderable
     */
    renderable<TAbstract extends new (...args: any[]) => Error = any, TError extends InstanceType<TAbstract> = InstanceType<TAbstract>>(abstract: TAbstract, renderable: ErrorRenderable<TError>): void;
    /**
     * @private
     * @param {*} error
     * @param {Request} request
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
import type { ErrorRenderable } from '#~';
import { ViewResponse } from '#response';
import { JsonResponse } from '#response';
import type { Application } from '#core';
//# sourceMappingURL=ErrorHandler.d.ts.map