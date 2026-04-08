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
   * @param {string} _
   * @returns {this}
   */
  name(_) {
    throw new TypeError('Fallback routes cannot be named.');
  }

  /**
   * @deprecated
   * @override
   * @param {number} _
   * @returns {this}
   */
  priority(_) {
    throw new TypeError('Fallback routes cannot be prioritized.');
  }
}
