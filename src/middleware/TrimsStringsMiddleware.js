/**
 * @import { PipelineAdvance } from '#~/index.js';
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 */

import Middleware from './Middleware.js';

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

    if (typeof value == 'object' && !!value) {
      for (const key in value)
        value[key] = this._trim(value[key]);
    }

    return value;
  }
}
