/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#core';
 * @import { Response } from '#response';
 */

import { Middleware } from '#middleware';

export default class MarksAsApiMiddleware extends Middleware {
  /**
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    request.isApi = true

    return await next();
  }
}
