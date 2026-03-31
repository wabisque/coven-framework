/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction, RouteGroup, RouteGroupCallback, RouteOptions } from '#~';
 */

import { Route, RouteBuilder, RouteFallbackBuilder, RouteMatch, RouterContext } from '#routing';
import { trimHttpPath } from '#util';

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
   * @type {[builder: RouteBuilder, offset: number][]}
   */
  _builders;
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
   * @type {RouteFallbackBuilder | undefined}
   */
  _fallbackBuilder;
  /**
   * @private
   * @readonly
   * @type {Route[]}
   */
  _routes;

  constructor() {
    this._aliases = {};
    this._context = new RouterContext();
    this._routes = [];
    this._builders = [];
  }

  /**
   * @template {Object} [TController = *]
   *
   * @overload
   * @param {RouteFallbackBuilder<TController>} builder
   * @returns {void}
   *
   * @overload
   * @param {RouteAction<TController>} action
   * @param {Pick<RouteOptions, 'middleware'>} [options = {}]
   * @returns {void}
   *
   * @param {[target: RouteFallbackBuilder | RouteAction, options?: Pick<RouteOptions, 'middleware'>]} args
   * @returns {void}
   */
  fallback(...args) {
    if (this._fallback || this._fallbackBuilder)
      throw new Error('Fallback route has already been defined. Only one fallback route is allowed.');

    if (args[0] instanceof RouteFallbackBuilder)
      this._fallbackBuilder = args[0];
    else {
      let [action, options = {}] = args;
      let { middleware } = options;

      this._fallback = new Route('*', '', action, { priority: -1, middleware: this._sanitizeMiddleware(middleware) });
    }
  }

  /**
   * @param {RouteGroup} group
   * @param {RouteGroupCallback} callback
   * @returns {void}
   */
  group(group, callback) {
    this._context.push(group);

    try {
      callback();
    } catch (/** @type {*} */ error) {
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
    this._resolve();

    let match = /** @type {[Route, Record<string, string>]?} */ (null);

    for (const route of this._routes) {
      const priority = match?.[0].priority ?? 0;
      const specificity = match?.[0].specificity ?? 0;
      const check = (priority >= 0 && (route.priority > priority || route.priority < 0))
        || (route.priority == priority && route.specificity > specificity);

      if (check) {
        const params = route.matches(method, url);

        if (params)
          match = [route, params];
      }
    }

    if (match)
      return new RouteMatch(...match);

    if (this._fallback)
      return new RouteMatch(this._fallback, {});

    return null;
  }

  /**
   * @template {Object} [TController = *]
   *
   * @overload
   * @param {RouteBuilder<TController>} builder
   * @returns {void}
   *
   * @overload
   * @param {'*' | HttpMethod[]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @param {RouteOptions} [options = {}]
   * @returns {void}
   *
   * @param {[target: RouteBuilder | '*' | HttpMethod[], signature?: string, action?: RouteAction, options?: RouteOptions]} args
   * @returns {void}
   */
  register(...args) {
    if (args[0] instanceof RouteBuilder)
      this._builders.push([args[0], this._routes.length]);
    else {
      let [methods, signature, action, options = {}] = args;
      let { priority = this._context.priority, middleware, name } = options;

      if (!methods.length)
        throw new TypeError('At least one HTTP method must be specified.');

      if (typeof name == 'string' && name in this._aliases)
        throw new Error(`Route name "${name}" is already in use. Route names must be unique.`);

      const route = new Route(
        methods,
        this._sanitizeSignature(/** @type {string} */(signature)),
        /** @type {RouteAction} */(action),
        {
          priority,
          middleware: this._sanitizeMiddleware(middleware),
          name: this._sanitizeName(name),
        }
      );

      if (typeof name == 'string')
        this._aliases[name] = route;

      this._routes.push(route);
    }
  }

  _resolve() {
    for (let index = 0; index < this._builders.length; index++) {
      const [builder, offset] = this._builders[index];
      const route = builder.build();

      if (typeof route.name == 'string') {
        if (route.name in this._aliases)
          throw new Error(`Route name "${route.name}" is already in use. Route names must be unique.`);

        this._aliases[route.name] = route;
      }

      this._routes.splice(offset + index, 0, route);
    }

    if (this._fallbackBuilder) {
      this._fallback = this._fallbackBuilder.build();
      this._fallbackBuilder = undefined;
    }

    this._builders.splice(0, this._builders.length);
  }

  /**
   * @private
   * @param {MiddlewareAssignable[]} [middleware]
   * @returns {MiddlewareAssignable[] | undefined}
   */
  _sanitizeMiddleware(middleware = undefined) {
    const result = [...this._context.middleware];

    if (middleware)
      result.push(...middleware);

    return result;
  }

  /**
   * @private
   * @param {string?} [name]
   * @return {string | null}
   */
  _sanitizeName(name = undefined) {
    if (name == null)
      return null;

    return this._context.name + name;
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
