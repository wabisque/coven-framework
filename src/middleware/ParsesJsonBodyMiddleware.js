/**
 * @import { PipelineAdvance } from '#~/index.js';
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 */

import Middleware from './Middleware.js';

export default class ParsesJsonBodyMiddleware extends Middleware {
  /**
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    if (/^application\/json/i.test(request.headers['content-type'] ?? '')) {
      const source = request.body.toString('utf-8').trim();
      const parsed = JSON.parse(source);

      request.input.merge(typeof parsed == 'object' && !!parsed && !Array.isArray(parsed) ? parsed : { value: parsed });
    }

    return await next();
  }
}
