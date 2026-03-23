/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction, RouteGroup, RouteGroupCallback } from '#~';
 */

import { getApp } from '#internal/app.js';
import { RouteBuilder, RouteFallbackBuilder, RouteGroupBuilder, Router } from '#routing';

export default class RouteFacade {
  /**
   * @private
   * @readonly
   * @type {Router}
   */
  static get _router() {
    return getApp().make(Router);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {'*' | HttpMethod | HttpMethod[]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @returns {RouteBuilder}
   */
  static any(methods, signature, action) {
    if (Array.isArray(methods) && !methods.length)
      throw new TypeError('any() requires at least one HTTP method.');

    const builder = new RouteBuilder(methods == '*' || Array.isArray(methods) ? methods : [methods], signature, action);

    this._router.register(builder);

    return builder;
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} middleware
   * @returns {void}
   */
  static default(action, middleware = []) {
    this._router.fallback(action, middleware);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @return {RouteBuilder}
   */
  static delete(signature, action) {
    return this.any('DELETE', signature, action);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {RouteAction<TController>} action
   * @returns {RouteFallbackBuilder}
   */
  static fallback(action) {
    const builder = new RouteFallbackBuilder(action);

    this._router.fallback(builder);

    return builder;
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @return {RouteBuilder}
   */
  static get(signature, action) {
    return this.any(['GET', 'HEAD'], signature, action);
  }

  /**
   * @overload
   * @param {RouteGroupCallback} callback
   * @returns {void}
   * 
   * @overload
   * @param {Partial<RouteGroup>} group
   * @param {RouteGroupCallback} callback
   * @returns {void}
   * 
   * @param {*[]} args
   * @returns {void}
   */
  static group(...args) {
    /** @type {Partial<RouteGroup> | undefined} */
    const group = typeof args[0] == 'function' ? undefined : args[0];
    /** @type {RouteGroupCallback} */
    const callback = typeof args[0] == 'function' ? args[0] : args[1];

    if (group && !Object.keys(group).length)
      throw new TypeError('At least one RouteGroup property must be specified.');

    this._router.group({
      middleware: group?.middleware ?? null,
      name: group?.name ?? null,
      prefix: group?.prefix ?? null,
      priority: group?.priority ?? null,
    }, callback);
  }

  /**
   * @param  {MiddlewareAssignable[]} middleware
   * @returns {RouteGroupBuilder}
   */
  static middleware(...middleware) {
    if (!middleware.length)
      throw new TypeError('middleware() requires at least one middleware function, class or alias.');

    return new RouteGroupBuilder(this._router).middleware(...middleware);
  }

  /**
   * @param  {string} name
   * @returns {RouteGroupBuilder}
   */
  static name(name) {
    return new RouteGroupBuilder(this._router).name(name);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @return {RouteBuilder}
   */
  static patch(signature, action) {
    return this.any('PATCH', signature, action);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @return {RouteBuilder}
   */
  static post(signature, action) {
    return this.any('POST', signature, action);
  }

  /**
   * @param {string} prefix
   * @returns {RouteGroupBuilder}
   */
  static prefix(prefix) {
    return new RouteGroupBuilder(this._router).prefix(prefix);
  }

  /**
   * @param {number} priority
   * @returns {RouteGroupBuilder}
   */
  static priority(priority) {
    return new RouteGroupBuilder(this._router).priority(priority);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @return {RouteBuilder}
   */
  static put(signature, action) {
    return this.any('PUT', signature, action);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {'*' | HttpMethod | HttpMethod[]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} [middleware = []]
   * @param {string} [name]
   * @returns {void}
   */
  static route(methods, signature, action, middleware = [], name = undefined) {
    if (!methods.length)
      throw new TypeError('route() requires at least one HTTP method.');

    this._router.register(methods == '*' || Array.isArray(methods) ? methods : [methods], signature, action, middleware, name);
  }
}
