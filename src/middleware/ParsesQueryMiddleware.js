/**
 * @import { PipelineAdvance } from '#~';
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 */

import Middleware from '#middleware/Middleware.js';
import QueryParser from '#util/QueryParser.js';

export default class ParsesQueryMiddleware extends Middleware {
  /**
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    request.query.merge(QueryParser.parse(request.search));

    return await next();
  }
}
