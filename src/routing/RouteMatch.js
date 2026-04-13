/**
 * @import { HttpMethod, MiddlewareAction, PipelinePipe, PipelinePipeExecutableAction, PipelinePipeExecutableEntity } from '#~';
 * @import { Application } from '#core';
 * @import { Request } from '#request';
 * @import { Route } from '#routing';
 */

import { ErrorHandler, NotFoundHttpError } from '#error';
import { Middleware, MiddlewareHandler } from '#middleware';
import { GenericResponse, Response } from '#response';
import { Pipeline } from '#util';

export default class RouteMatch {
  /**
   * @readonly
   * @type {Record<string, string> | undefined}
   */
  params;

  /**
   * @private
   * @type {Pipeline | undefined}
   */
  _pipeline;
  /**
   * @private
   * @readonly
   * @type {Route | undefined}
   */
  _route;

  /**
   * @readonly
   * @type {'*' | HttpMethod[]}
   */
  get methods() {
    return this._route?.methods ?? '*';
  }

  /**
   * @readonly
   * @type {string?}
   */
  get name() {
    return this._route?.name ?? null;
  }

  /**
   * @readonly
   * @type {string}
   */
  get signature() {
    return this._route?.signature ?? '';
  }

  /**
   * @param {Route} [route]
   * @param {Record<string, string>} [params]
   */
  constructor(route = undefined, params = undefined) {
    this._route = route;
    this.params = params;
  }

  /**
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  async execute(request) {
    this._pipeline ??= new Pipeline(request, async (request) => {
      try {
        if (!this._route)
          throw new NotFoundHttpError(`Route "${request.method} ${request.path}" not found.`);

        const response = await (Array.isArray(this._route.action)
          ? request.app.make(this._route.action[0])[this._route.action[1]](request)
          : this._route.action(request));

        return response instanceof Response ? response : new GenericResponse(response);
      } catch (/** @type {*} */ error) {
        return request.app.make(ErrorHandler).handle(request, error);
      }
    }, this._fetchMiddlewarePipes(request.app));

    return await this._pipeline.run();
  }

  /**
   * @param {Application} app
   * @returns {PipelinePipe<Request, Response>[]}
   */
  _fetchMiddlewarePipes(app) {
    const middlewareHandler = app.make(MiddlewareHandler);
    const usables = [...middlewareHandler.middleware];
    /** @type {PipelinePipe<Request, Response>[]} */
    const pipes = [];

    if (this._route) {
      for (const assignable of this._route.middleware) {
        if (typeof assignable == 'string')
          usables.push(...middlewareHandler.resolve(assignable));
        else
          usables.push(assignable);
      }
    }

    for (const usable of usables) {
      /** @type {typeof Middleware | MiddlewareAction} */
      let middleware;
      let args;

      if (Array.isArray(usable)) {
        const [head, ...trail] = usable;

        middleware = head;
        args = trail;
      } else
        middleware = usable;

      if (Middleware.prototype.isPrototypeOf(middleware.prototype)) {
        const instance = app.make(/** @type {typeof Middleware} */(middleware));

        pipes.push(args ? /** @type {PipelinePipeExecutableEntity<Request, Response>} */ ([instance, ...args]) : instance);
      } else
        pipes.push(args ? /** @type {PipelinePipeExecutableAction<Request, Response>} */ ([middleware, ...args]) : /** @type {MiddlewareAction} */ (middleware));
    }

    return pipes;
  }
}
