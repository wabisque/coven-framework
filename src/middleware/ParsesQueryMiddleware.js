/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#request';
 * @import { Response } from '#response';
 */

import { Middleware } from '#middleware';
import { QiwiParser } from '#qiwi';

export default class ParsesQueryMiddleware extends Middleware {
  /**
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    request.query.merge(new QiwiParser(request.search).parse());

    return await next();
  }
}
