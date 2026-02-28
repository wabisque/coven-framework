/**
 * @import Router from './Router.js';
 * @import { MiddlewareAssignable, RouteAction } from '#~/index.js';
 */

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
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @type {MiddlewareAssignable[] | undefined}
   */
  _middleware;
  /**
   * @private
   * @readonly
   * @type {Router}
   */
  _router;

  /**
   * @param {Router} router
   * @param {RouteAction<TController>} action
   */
  constructor(router, action) {
    this._router = router;
    this._action = action;

    this._done = false;
  }

  /**
   * @returns {void}
   */
  build() {
    if (this._done)
      throw new Error('Route already built.');

    this._router.fallback(
      /** @type {*} */(this._action),
      this._middleware
    );

    this._done = true;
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
