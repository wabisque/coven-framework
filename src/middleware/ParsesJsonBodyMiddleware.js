/**
 * @import { PipelineAdvance } from '#~';
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 */

import Middleware from '#middleware/Middleware.js';

export default class ParsesJsonBodyMiddleware extends Middleware {
  /**
   * @override
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    if (/application\/json/i.test(request.headers['content-type'] ?? '')) {
      const value = JSON.parse(request.content);

      request.input.merge(typeof value == 'object' && value && !Array.isArray(value) ? value : { value });
    }

    return await next();
  }
}
