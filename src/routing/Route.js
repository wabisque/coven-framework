/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction } from '#~/index.js';
 */

import { routeSignatureToPattern, trimHttpPath, validateRouteSignature } from '#util/helpers.js';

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
   * @type {string?}
   */
  name;
  /**
   * @readonly
   * @type {string}
   */
  signature;
  /**
   * @private
   * @readonly
   * @type {HttpMethod[]}
   */
  _methods;
  /**
   * @private
   * @readonly
   * @type {MiddlewareAssignable[]}
   */
  _middleware;
  /**
   * @private
   * @readonly
   * @type {RegExp}
   */
  _regexp;

  /**
   * @readonly
   * @type {HttpMethod[]}
   */
  get methods() {
    return [ ...this._methods ];
  }

  /**
   * @readonly
   * @type {MiddlewareAssignable[]}
   */
  get middleware() {
    return [ ...this._middleware ];
  }

  /**
   * @readonly
   * @type {RegExp}
   */
  get regexp() {
    return new RegExp(this._regexp);
  }

  /**
   * @param {HttpMethod[]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} [middleware = []]
   * @param {string?} [name = null]
   */
  constructor(methods, signature, action, middleware = [], name = null) {
    validateRouteSignature(signature = trimHttpPath(signature));

    this._methods = [ ...new Set(methods) ];
    this.signature = signature;
    this.action = action;
    this._middleware = middleware;
    this.name = name;

    this._regexp = new RegExp(`^${routeSignatureToPattern(this.signature)}$`);
  }

  /**
   * @param {HttpMethod} method
   * @param {string} url
   * @returns {Record<string, string>?}
   */
  matches(method, url) {
    if(this._methods.includes(method)) {
      const match = this._regexp.exec(trimHttpPath(new URL(url, 'file:///').pathname));

      if(!!match) {
        const params = match.groups ?? {};

        for(const key in params) {
          if(params[key] == undefined)
            delete params[key];
        }

        return params;
      }
    }

    return null;
  }
}
