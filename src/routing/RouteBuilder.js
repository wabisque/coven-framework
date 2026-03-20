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
   * @type {'*' | HttpMethod[]}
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
   * @param {'*' | HttpMethod[]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   */
  constructor(methods, signature, action) {
    if (!methods.length)
      throw new TypeError('At least one HTTP method must be specified.');

    this._methods = methods;
    this._signature = signature;
    this._action = action;
  }

  /**
   * @returns {Route}
   */
  build() {
    return new Route(
      /** @type {'*' | HttpMethod[]} */(this._methods),
      this._signature,
      this._action,
      this._middleware,
      this._name,
      this._priority,
    );
  }

  /**
   * @param {MiddlewareAssignable[]} middleware
   * @returns {this}
   */
  middleware(...middleware) {
    if (!middleware.length)
      throw new TypeError('At least one middleware function, class or alias is required.');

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
