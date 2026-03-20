/**
 * @import { MiddlewareUsable } from '#~';
 */

export default class MiddlewareHandler {
  /**
   * @private
   * @readonly
   * @type {MiddlewareUsable[]}
   */
  _globals;
  /**
   * @private
   * @readonly
   * @type {Record<string, MiddlewareUsable[]>}
   */
  _groups;

  /**
   * @readonly
   * @type {MiddlewareUsable[]}
   */
  get middleware() {
    return [...this._globals];
  }

  constructor() {
    this._globals = [];
    this._groups = {};
  }

  /**
   * @param {string} name
   * @param  {MiddlewareUsable[]} middleware
   * @returns {void}
   */
  group(name, ...middleware) {
    if (!middleware.length)
      throw new Error('Middleware cannot be empty.');

    if (name in this._groups)
      throw new Error(`Middleware group '${name}' already defined.`);

    this._groups[name] = middleware;
  }

  /**
   * @param {string} name
   * @returns {MiddlewareUsable[]}
   */
  resolve(name) {
    if (name in this._groups)
      return this._groups[name];

    throw new Error(`Middleware group '${name}' not defined.`);
  }

  /**
   * @param  {MiddlewareUsable[]} middleware
   * @returns {void}
   */
  use(...middleware) {
    if (!middleware.length)
      throw new Error('Middleware cannot be empty.');

    this._globals.push(...middleware);
  }
}
