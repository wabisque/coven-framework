/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction, RouteActionFunction, RouteActionTuple, RouteGroup, RouteGroupCallback } from '#~/index.js';
 * @import Application from '#core/Application.js';
 */

import Route from './Route.js';
import RouteMatch from './RouteMatch.js';
import RouterContext from './RouterContext.js';
import { trimHttpPath } from '#util/helpers.js';

export default class Router {
  /**
   * @private
   * @readonly
   * @type {Record<string, Route>}
   */
  _aliases;
  /**
   * @private
   * @readonly
   * @type {Application}
   */
  _app;
  /**
   * @private
   * @readonly
   * @type {RouterContext}
   */
  _context;
  /**
   * @private
   * @type {Route | undefined}
   */
  _fallback;
  /**
   * @private
   * @readonly
   * @type {Route[]}
   */
  _routes;

  /**
   * @param {Application} app
   */
  constructor(app) {
    this._app = app;

    this._aliases = {};
    this._context = new RouterContext;
    this._routes = [];
  }

  /**
   * @template {Object} [TController = *]
   * 
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} [middleware]
   * @returns {void}
   */
  fallback(action, middleware = undefined) {
    if (!!this._fallback)
      throw new Error('Fallback route already set.');

    this._fallback = new Route(
      ['ACL', 'BIND', 'CHECKOUT', 'CONNECT', 'COPY', 'DELETE', 'GET', 'HEAD', 'LINK', 'LOCK', 'M-SEARCH', 'MERGE', 'MKACTIVITY', 'MKCALENDAR', 'MKCOL', 'MOVE', 'NOTIFY', 'OPTIONS', 'PATCH', 'POST', 'PROPFIND', 'PROPPATCH', 'PURGE', 'PUT', 'QUERY', 'REBIND', 'REPORT', 'SEARCH', 'SOURCE', 'SUBSCRIBE', 'TRACE', 'UNBIND', 'UNLINK', 'UNLOCK', 'UNSUBSCRIBE'],
      '',
      /** @type {*} */(action),
      this._sanitizeMiddleware(middleware),
    );
  }

  /**
   * @param {RouteGroup} group
   * @param {RouteGroupCallback} callback
   * @returns {Promise<void>}
   */
  async group(group, callback) {
    this._context.push(group);

    try {
      await (typeof callback == 'function' ? callback() : import(callback));
    } catch (error) {
      throw error;
    } finally {
      this._context.pop();
    }
  }

  /**
   * @param {HttpMethod} method 
   * @param {string} url
   */
  match(method, url) {
    for (const route of this._routes) {
      const params = route.matches(method, url);

      if (!!params)
        return new RouteMatch(route, params);
    }

    if (!!this._fallback)
      return new RouteMatch(this._fallback, {});

    return null;
  }

  /**
   * @template {Object} [TController = *]
   * 
   * @param {HttpMethod[]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} [middleware]
   * @param {string} [name]
   * @returns {void}
   */
  register(methods, signature, action, middleware = undefined, name = undefined) {
    name = this._sanitizeName(name);

    if (typeof name == 'string' && name in this._aliases)
      throw new Error(`Route named '${name}' already exists`);

    const route = new Route(
      methods,
      this._sanitizeSignature(signature),
      /** @type {*} */(action),
      this._sanitizeMiddleware(middleware),
      name
    );

    if (typeof name == 'string')
      this._aliases[name] = route;

    this._routes.push(route);
  }

  /**
   * @private
   * @param {MiddlewareAssignable[]} [middleware]
   * @returns {MiddlewareAssignable[] | undefined}
   */
  _sanitizeMiddleware(middleware = undefined) {
    const result = this._context.middleware;

    if (!!middleware)
      result.push(...middleware);

    return result;
  }

  /**
   * @private
   * @param {string} [name]
   * @return {string | undefined}
   */
  _sanitizeName(name = undefined) {
    return typeof name == 'string' ? this._context.name + name : name;
  }

  /**
   * @private
   * @param {string} signature
   * @return {string}
   */
  _sanitizeSignature(signature) {
    return this._context.prefix + trimHttpPath(signature);
  }
}
