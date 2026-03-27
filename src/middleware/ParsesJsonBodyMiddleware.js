/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#request';
 * @import { Response } from '#response';
 */

import { Middleware } from '#middleware';

export default class ParsesJsonBodyMiddleware extends Middleware {
  /**
   * @override
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    if (request.isJson && request.content.length) {
      const value = JSON.parse(request.content);

      request.input.merge(
        Object.prototype.isPrototypeOf(value) && value.constructor == Object || Object.getPrototypeOf(value) == null
          ? value
          : { value }
      );
    }

    return await next();
  }
}
