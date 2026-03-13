/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction, RouteGroup, RouteGroupCallback } from '#~';
 */

import { getApp } from '#internal/app.js';
import {
  RouteBuilder,
  RouteFallbackBuilder,
  RouteGroupBuilder,
  Router,
} from '#routing';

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
    return this.match('DELETE', signature, action);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {RouteAction<TController>} action
   * @returns {RouteFallbackBuilder}
   */
  static fallback(action) {
    const builder = new RouteFallbackBuilder(action);

    return (this._router.fallback(builder), builder);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @return {RouteBuilder}
   */
  static get(signature, action) {
    return this.match(['GET', 'HEAD'], signature, action);
  }

  /**
   * @param {Partial<RouteGroup>} group
   * @param {RouteGroupCallback} callback
   * @returns {void}
   */
  static group(group, callback) {
    this._router.group(
      {
        middleware: group.middleware ?? null,
        name: group.name ?? null,
        prefix: group.prefix ?? null,
        priority: group.priority ?? null,
      },
      callback,
    );
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {'*' | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @returns {RouteBuilder}
   */
  static match(methods, signature, action) {
    const builder = new RouteBuilder(
      methods == '*' || Array.isArray(methods) ? methods : [methods],
      signature,
      action,
    );

    return (this._router.register(builder), builder);
  }

  /**
   * @param  {[middleware: MiddlewareAssignable, ...others: MiddlewareAssignable[]]} middleware
   * @returns {RouteGroupBuilder}
   */
  static middleware(...middleware) {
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
    return this.match('PATCH', signature, action);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @return {RouteBuilder}
   */
  static post(signature, action) {
    return this.match('POST', signature, action);
  }

  /**
   * @param  {string} prefix
   * @returns {RouteGroupBuilder}
   */
  static prefix(prefix) {
    return new RouteGroupBuilder(this._router).prefix(prefix);
  }

  /**
   * @param  {number} priority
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
    return this.match('PUT', signature, action);
  }

  /**
   * @template {new (...args: *[]) => *} [TController = *]
   *
   * @param {'*' | HttpMethod | [method: HttpMethod, ...others: HttpMethod[]]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} [middleware]
   * @param {string} [name]
   * @returns {void}
   */
  static route(
    methods,
    signature,
    action,
    middleware = undefined,
    name = undefined,
  ) {
    this._router.register(
      methods == '*' || Array.isArray(methods) ? methods : [methods],
      signature,
      action,
      middleware,
      name,
    );
  }
}
