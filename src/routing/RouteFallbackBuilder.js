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
  }

  /**
   * @override
   * @param {string} name
   * @returns {this}
   */
  name(name) {
    throw new TypeError('Fallback routes cannot be named.')
  }
}
