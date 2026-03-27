/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction } from '#~';
 */

import { SarkicParser } from '#sarkic';
import { trimHttpPath } from '#util';

/**
 * @template {new (...args: *[]) => *} [TController = *]
 */
export default class Route {
  /**
   * @readonly
   * @type {RouteAction<TController>}
   */
  action;
  /**
   * @readonly
   * @type {'*' | HttpMethod[]}
   */
  methods;
  /**
   * @readonly
   * @type {MiddlewareAssignable[]}
   */
  middleware;
  /**
   * @readonly
   * @type {string?}
   */
  name;
  /**
   * @readonly
   * @type {number}
   */
  priority;
  /**
   * @readonly
   * @type {string}
   */
  signature;
  /**
   * @readonly
   * @type {number}
   */
  specificity;

  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _regexp;

  /**
   * @readonly
   * @type {RegExp}
   */
  get regexp() {
    return new RegExp(this._regexp);
  }

  /**
   * @param {'*' | HttpMethod[]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} [middleware = []]
   * @param {string?} [name = null]
   * @param {number} [priority = 0]
   */
  constructor(methods, signature, action, middleware = [], name = null, priority = 0) {
    if (Array.isArray(methods) && !methods.length)
      throw new TypeError('At least one HTTP method must be specified.');

    const parseResult = new SarkicParser(signature).parse();

    if (priority < -1)
      throw new RangeError(`Invalid priority ${priority}. Priority must be -1 or greater.`);

    this.methods = this._sanitizeMethods(methods);
    this.signature = parseResult.signature;
    this.action = action;
    this.middleware = middleware;
    this.name = name;
    this.priority = priority | 0;

    this._regexp = parseResult.regexp;
    this.specificity = parseResult.specificity;
  }

  /**
   * @param {HttpMethod} method
   * @param {string} url
   * @returns {Record<string, string>?}
   */
  matches(method, url) {
    if (this.methods == '*' || this.methods.includes(method)) {
      const match = this._regexp.exec(trimHttpPath(new URL(url, 'file://').pathname));

      if (match) {
        const params = match.groups ?? {};

        for (const key in params) {
          if (params[key] == null)
            delete params[key];
          else
            params[key] = decodeURIComponent(params[key]);
        }

        return params;
      }
    }

    return null;
  }

  /**
   * @param {'*' | HttpMethod[]} methods
   * @returns {'*' | HttpMethod[]}
   */
  _sanitizeMethods(methods) {
    if (typeof methods == 'string')
      return methods;

    /** @type {HttpMethod[]} */
    const result = [];

    for (let i = 0; i < methods.length; i++) {
      if (!result.includes(methods[i]))
        result.push(methods[i]);
    }

    return result;
  }
}
