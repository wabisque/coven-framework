/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction } from '#~/index.js';
 */

import Route from './Route.js';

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
   * @readonly
   * @type {'*' | [HttpMethod, ...HttpMethod[]]}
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
   * @type {string}
   */
  _signature;

  /**
   * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   */
  constructor(methods, signature, action) {
    this._methods = methods;
    this._signature = signature;
    this._action = action;
  }

  /**
   * @returns {Route}
   */
  build() {
    return new Route(
      this._methods,
      this._signature,
      this._action,
      this._middleware,
      this._name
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

  /**
   * @param {string} name
   * @returns {this}
   */
  name(name) {
    this._name = name;

    return this;
  }
}
