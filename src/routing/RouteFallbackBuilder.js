/**
 * @import { RouteAction } from '#~';
 */

import Route from '#routing/Route.js';
import RouteBuilder from '#routing/RouteBuilder.js';

/**
 * @template {Object} [TController = *]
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
