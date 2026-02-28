/**
 * @import Router from './Router.js';
 * @import { HttpMethod, MiddlewareAssignable, RouteAction, RouteActionFunction, RouteActionTuple } from '#~/index.js';
 */

/**
 * @template {Object} [TController = *]
 */
export default class RouteBuilder {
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
   * @readonly
   * @type {HttpMethod[]}
   */
  _methods;
  /**
   * @private
   * @type {MiddlewareAssignable[] | undefined}
   */
  _middleware;
  /**
   * @private
   * @type {string | undefined}
   */
  _name;
  /**
   * @private
   * @readonly
   * @type {Router}
   */
  _router;
  /**
   * @private
   * @readonly
   * @type {string}
   */
  _signature;

  /**
   * @param {Router} router
   * @param {HttpMethod[]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   */
  constructor(router, methods, signature, action) {
    this._router = router;
    this._methods = methods;
    this._signature = signature;
    this._action = action;

    this._done = false;
  }

  /**
   * @returns {void}
   */
  build() {
    if (this._done)
      throw new Error('Route already built.');

    this._router.register(
      this._methods,
      this._signature,
      /** @type {*} */(this._action),
      this._middleware,
      this._name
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

  /**
   * @param {string} name
   * @returns {this}
   */
  name(name) {
    this._name = name;

    return this;
  }
}
