/**
 * @import { MiddlewareUsable } from '#~/index.js';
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
   * @param  {[middleware: MiddlewareUsable, ...others: MiddlewareUsable[]]} middleware
   * @returns {void}
   */
  group(name, ...middleware) {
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
      return [...this._groups[name]];

    throw new Error(`Middleware group '${name}' not defined.`);
  }

  /**
   * @param  {[middlware: MiddlewareUsable, ...others: MiddlewareUsable[]]} middleware
   * @returns {void}
   */
  use(...middleware) {
    this._globals.push(...middleware);
  }
}
