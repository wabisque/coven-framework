/**
 * @import { PipelineAdvance } from '#~/index.js';
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 */

import Middleware from './Middleware.js';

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

    if (typeof value == 'object' && !!value) {
      for (const key in value)
        value[key] = this._convert(value[key]);
    }

    return value;
  }
}
