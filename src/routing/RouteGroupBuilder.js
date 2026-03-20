/**
 * @import { MiddlewareAssignable, RouteGroupCallback } from '#~';
 * @import { Router } from '#routing';
 */

export default class RouteGroupBuilder {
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
   * @type {string | undefined}
   */
  _name;
  /**
   * @private
   * @type {string | undefined}
   */
  _prefix;
  /**
   * @private
   * @type {number | undefined}
   */
  _priority;
  /**
   * @private
   * @readonly
   * @type {Router}
   */
  _router;

  /**
   * @param {Router} router
   */
  constructor(router) {
    this._router = router;

    this._done = false;
  }

  /**
   * @param {RouteGroupCallback} callback
   * @returns {void}
   */
  group(callback) {
    if (this._done)
      throw new Error('Route group has already been created. group() can only be called once per builder.');

    this._router.group({
      middleware: this._middleware ?? null,
      name: this._name ?? null,
      prefix: this._prefix ?? null,
      priority: this._priority ?? null,
    }, callback);

    this._done = true;
  }

  /**
   * @param  {MiddlewareAssignable[]} middleware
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
   * @param {string} prefix
   * @returns {this}
   */
  prefix(prefix) {
    this._prefix = prefix;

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
