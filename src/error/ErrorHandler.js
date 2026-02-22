/**
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 */

import HttpError from './HttpError.js';
import ServerHttpError from './ServerHttpError.js';

export default class ErrorHandler {
  /**
   * @param {*} error
   * @param {Request?} [request = null]
   * @returns {Response}
   */
  render(error, request = null) {
    if(error instanceof HttpError)
      return error.render();

    error = (error instanceof Error
      ? new ServerHttpError(error.message, { cause: error.cause })
      : new ServerHttpError);
      
    return error.render();
  }

  /**
   * @param {*} error
   * @param {Request?} [request = null]
   * @returns {Response}
   */
  handle(error, request = null) {
    return this.render(error, request);
  }
}
