/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#request';
 * @import { Response } from '#response';
 */

import { Middleware } from '#middleware';

export default class TrimsStringsMiddleware extends Middleware {
  /**
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    request.input.merge(this._trim(request.input.all));
    request.query.merge(this._trim(request.query.all));
    request.params.merge(this._trim(request.params.all));

    return await next();
  }

  /**
   * @param {*} value
   * @returns {*}
   */
  _trim(value) {
    if (typeof value == 'string')
      return value.trim();

    if (Array.isArray(value) || Object.prototype.isPrototypeOf(value) && value.constructor == Object || Object.getPrototypeOf(value) == null) {
      for (const key in value)
        value[key] = this._trim(value[key]);
    }

    return value;
  }
}
