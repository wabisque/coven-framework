/**
 * @import { RouteAction } from '#~';
 */

import { RouteBuilder } from '#routing';

/**
 * @template {new (...args: *[]) => *} [TController = *]
 */
export default class RouteFallbackBuilder extends RouteBuilder {
  /**
   * @param {RouteAction<TController>} action
   */
  constructor(action) {
    super('*', '', action);

    this._priority = -1;
  }

  /**
   * @deprecated
   * @override
   * @param {string} name
   * @returns {this}
   */
  // @ts-ignore
  name(name) {
    throw new TypeError('Fallback routes cannot be named.');
  }

  /**
   * @deprecated
   * @override
   * @param {number} priority
   * @returns {this}
   */
  // @ts-ignore
  priority(priority) {
    throw new TypeError('Fallback routes cannot be prioritized.');
  }
}
