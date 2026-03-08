/**
 * @import { Response } from '#core';
 */

import { HttpError, ServerHttpError } from '#error';

export default class ErrorHandler {
  /**
   * @param {*} error
   * @returns {Response}
   */
  render(error) {
    if (error instanceof HttpError)
      return error.render();

    if (error instanceof Error) {
      const oldError = error;

      error = new ServerHttpError(oldError.message, { cause: oldError });
      error.stack = oldError.stack;
    } else
      error = new ServerHttpError(String(error));

    return error.render();
  }

  /**
   * @param {*} error
   * @returns {Response}
   */
  handle(error) {
    return this.render(error);
  }
}
