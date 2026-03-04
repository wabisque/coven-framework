/**
 * @import { MiddlewareAssignable, RouteAction } from '#~/index.js';
 */

import Route from './Route.js';

/**
 * @template {Object} [TController = *]
 */
export default class RouteFallbackBuilder {
  /**
   * @private
   * @readonly
   * @type {RouteAction<TController>}
   */
  _action;
  /**
   * @private
   * @type {MiddlewareAssignable[] | undefined}
   */
  _middleware;

  /**
   * @param {RouteAction<TController>} action
   */
  constructor(action) {
    this._action = action;
  }

  /**
   * @returns {Route}
   */
  build() {
    return new Route(
      '*',
      '',
      this._action,
      this._middleware,
    );
  }

  /**
   * @param  {[middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]]} middleware
   * @returns {this}
   */
  middleware(...middleware) {
    (this._middleware ??= []).push(...middleware);

    return this;
  }
}
