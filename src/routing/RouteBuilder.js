/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction } from '#~';
 */

import { Route } from '#routing';

/**
 * @template {new (...args: *[]) => *} [TController = *]
 */
export default class RouteBuilder {
  /**
   * @protected
   * @readonly
   * @type {RouteAction<TController>}
   */
  _action;
  /**
   * @protected
   * @readonly
   * @type {'*' | [HttpMethod, ...HttpMethod[]]}
   */
  _methods;
  /**
   * @protected
   * @type {MiddlewareAssignable[] | undefined}
   */
  _middleware;
  /**
   * @protected
   * @type {string | undefined}
   */
  _name;
  /**
   * @protected
   * @type {number | undefined}
   */
  _priority;
  /**
   * @protected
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
      this._name,
      this._priority,
    );
  }

  /**
   * @param  {[middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]]} middleware
   * @returns {this}
   */
  middleware(...middleware) {
    this._middleware ??= [];
    this._middleware.push(...middleware);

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

  /**
   * @param {number} priority
   * @returns {this}
   */
  priority(priority) {
    this._priority = priority;

    return this;
  }
}
