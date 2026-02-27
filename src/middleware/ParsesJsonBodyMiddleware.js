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
      const record = JSON.parse(request.body.toString('utf-8'));

      if (!record || typeof record != 'object' || Array.isArray(record))
        throw new Error('Invalid JSON body');

      request.input.merge(record);
    }

    return await next();
  }
}
