/**
 * @import Route from './Route.js';
 * @import { HttpMethod, MiddlewareAction, PipelinePipe, PipelinePipeExecutableAction, PipelinePipeExecutableEntity } from '#~/index.js';
 * @import Application from '#core/Application.js';
 * @import Request from '#core/Request.js';
 */

import Response from '#core/Response.js';
import Middleware from '#middleware/Middleware.js';
import MiddlewareHandler from '#middleware/MiddlewareHandler.js';
import Pipeline from '#util/Pipeline.js';

export default class RouteMatch {
  /**
   * @private
   * @readonly
   * @type {Record<string, string>}
   */
  _params;
  /**
   * @private
   * @type {Pipeline | undefined}
   */
  _pipeline;
  /**
   * @private
   * @readonly
   * @type {Route}
   */
  _route;

  /**
   * @readonly
   * @type {'*' | [HttpMethod, ...HttpMethod[]]}
   */
  get methods() {
    return this._route.methods;
  }

  /**
   * @readonly
   * @type {string?}
   */
  get name() {
    return this._route.name;
  }

  /**
   * @readonly
   * @type {Record<string, string>}
   */
  get params() {
    return { ...this._params };
  }

  /**
   * @readonly
   * @type {string}
   */
  get signature() {
    return this._route.signature;
  }

  /**
   * @param {Route} route
   * @param {Record<string, string>} params
   */
  constructor(route, params) {
    this._route = route;
    this._params = params;
  }

  /**
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  async execute(request) {
    this._pipeline ??= new Pipeline(
      request,
      async request => {
        const response = await (Array.isArray(this._route.action)
          ? request.app.make(this._route.action[0])[this._route.action[1]](request)
          : this._route.action(request));

        return response instanceof Response ? response : new Response(response);
      },
      this._fetchMiddlewarePipes(request.app)
    );

    return await this._pipeline.run();
  }

  /**
   * @param {Application} app
   * @returns {PipelinePipe<Request, Response>[]}
   */
  _fetchMiddlewarePipes(app) {
    const middlewareHandler = app.make(MiddlewareHandler);
    const usables = middlewareHandler.middleware;
    /**
     * @type {PipelinePipe<Request, Response>[]}
     */
    const pipes = [];

    for (const assignable of this._route.middleware) {
      if (typeof assignable == 'string')
        usables.push(...middlewareHandler.resolve(assignable));
      else
        usables.push(assignable);
    }

    for (const usable of usables) {
      /**
       * @type {typeof Middleware | MiddlewareAction}
       */
      let middleware;
      let args;

      if (Array.isArray(usable)) {
        const [head, ...trail] = usable;

        middleware = head;
        args = trail;
      } else
        middleware = usable;

      if (middleware == Middleware || Middleware.isPrototypeOf(middleware)) {
        const instance = app.make(/** @type {typeof Middleware} */(middleware));

        pipes.push(args
          ? /** @type {PipelinePipeExecutableEntity<Request, Response>} */ ([instance, ...args])
          : instance);
      } else
        pipes.push(args
          ? /** @type {PipelinePipeExecutableAction<Request, Response>} */ ([middleware, ...args])
          : /** @type {MiddlewareAction} */ (middleware));
    }

    return pipes;
  }
}
