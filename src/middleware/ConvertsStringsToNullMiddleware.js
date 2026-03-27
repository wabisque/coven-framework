/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#request';
 * @import { Response } from '#response';
 */

import { Middleware } from '#middleware';

export default class ConvertsStringsToNullMiddleware extends Middleware {
  /**
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  async handle(request, next) {
    request.input.merge(this._convert(request.input.all));
    request.query.merge(this._convert(request.query.all));
    request.params.merge(this._convert(request.params.all));

    return await next();
  }

  /**
   * @param {*} value
   * @returns {*}
   */
  _convert(value) {
    if (value == '')
      return null;

    if (Array.isArray(value) || Object.prototype.isPrototypeOf(value) && value.constructor == Object || Object.getPrototypeOf(value) == null) {
      for (const key in value)
        value[key] = this._convert(value[key]);
    }

    return value;
  }
}
