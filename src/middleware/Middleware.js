/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#core';
 * @import { Response } from '#response';
 */

/**
 * @abstract
 */
export default class Middleware {
  constructor() {
    if (new.target == Middleware)
      throw new TypeError('Cannot construct Middleware instances directly.');
  }

  /**
   * @abstract
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    throw new Error(`${this.constructor.name} must implemente the [handle] method.`);
  }
}
