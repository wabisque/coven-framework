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
   * @returns {Promise<void>}
   */
  async group(callback) {
    if (this._done)
      throw new Error('Route group builder already grouped.');

    await this._router.group(
      {
        middleware: this._middleware ?? null,
        name: this._name ?? null,
        prefix: this._prefix ?? null,
        priority: this._priority ?? null,
      },
      callback
    );

    this._done = true;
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
