/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction } from '#~';
 */

import { trimHttpPath } from '#util/helpers.js';
import RouteSignatureParser from '#util/RouteSignatureParser.js';

/**
 * @template {Object} [TController = *]
 */
export default class Route {
  /**
   * @readonly
   * @type {RouteAction<TController>}
   */
  action;
  /**
   * @readonly
   * @type {'*' | readonly [HttpMethod, ...HttpMethod[]]}
   */
  methods;
  /**
   * @readonly
   * @type {readonly MiddlewareAssignable[]}
   */
  middleware;
  /**
   * @readonly
   * @type {string?}
   */
  name;
  /**
   * @readonly
   * @type {Readonly<RegExp>}
   */
  regexp;
  /**
   * @readonly
   * @type {string}
   */
  signature;

  /**
   * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} [middleware = []]
   * @param {string?} [name = null]
   */
  constructor(methods, signature, action, middleware = [], name = null) {
    this.methods = this._sanitizeMethods(methods);
    this.signature = trimHttpPath(signature);
    this.action = action;
    this.middleware = middleware;
    this.name = name;

    this.regexp = RouteSignatureParser.parse(this.signature);
  }

  /**
   * @param {HttpMethod} method
   * @param {string} url
   * @returns {Record<string, string>?}
   */
  matches(method, url) {
    if (this.methods == '*' || this.methods.includes(method)) {
      const match = this.regexp.exec(trimHttpPath(new URL(url, 'file://').pathname));

      if (match) {
        const params = match.groups ?? {};

        for (const key in params) {
          if (params[key] == undefined)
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
   * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
   * @returns {'*' | [HttpMethod, ...HttpMethod[]]}
   */
  _sanitizeMethods(methods) {
    if (typeof methods == 'string')
      return methods;

    /**
     * @type {[HttpMethod, ...HttpMethod[]]}
     */
    const result = [methods[0]];

    for (let i = 1; i < methods.length; i++) {
      if (!result.includes(methods[i]))
        result.push(methods[i]);
    }

    return result;
  }
}
