/**
 * @import { PipelineAdvance } from '#~/index.js';
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 */

export default class Middleware {
  /**
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    throw new Error(`${this.constructor.name} must implemente the [handle] method.`);
  }
}
