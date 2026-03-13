/**
 * @import { HttpMethod, MiddlewareAssignable, RouteAction } from '#~';
 */

import { SarkicParser } from "#sarkic";
import { trimHttpPath } from "#util";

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
   * @type {number}
   */
  priority;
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
   * @readonly
   * @type {number}
   */
  specificity;

  /**
   * @param {'*' | [method: HttpMethod, ...others: HttpMethod[]]} methods
   * @param {string} signature
   * @param {RouteAction<TController>} action
   * @param {MiddlewareAssignable[]} [middleware = []]
   * @param {string?} [name = null]
   * @param {number} [priority = 0]
   */
  constructor(
    methods,
    signature,
    action,
    middleware = [],
    name = null,
    priority = 0,
  ) {
    const parseResult = new SarkicParser(signature).parse();

    if (priority < -1) throw new Error("Priority cannot be less than -1.");

    this.methods = this._sanitizeMethods(methods);
    this.signature = parseResult.signature;
    this.action = action;
    this.middleware = middleware;
    this.name = name;
    this.priority = priority | 0;

    this.regexp = parseResult.regexp;
    this.specificity = parseResult.specificity;
  }

  /**
   * @param {HttpMethod} method
   * @param {string} url
   * @returns {Record<string, string>?}
   */
  matches(method, url) {
    if (this.methods == "*" || this.methods.includes(method)) {
      const match = this.regexp.exec(
        trimHttpPath(new URL(url, "file://").pathname),
      );

      if (match) {
        const params = match.groups ?? {};

        for (const key in params)
          params[key] == null
            ? delete params[key]
            : (params[key] = decodeURIComponent(params[key]));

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
    if (typeof methods == "string") return methods;

    /**
     * @type {[HttpMethod, ...HttpMethod[]]}
     */
    const result = [methods[0]];

    for (let i = 1; i < methods.length; i++) {
      if (!result.includes(methods[i])) result.push(methods[i]);
    }

    return result;
  }
}
