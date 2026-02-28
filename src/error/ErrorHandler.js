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
    if (error instanceof HttpError)
      return error.render();

    if (error instanceof Error) {
      const old = error;

      error = new ServerHttpError(error.message, { cause: error.cause });
      error.stack = old.stack;
    } else
      error = new ServerHttpError(String(error));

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
