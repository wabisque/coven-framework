import { HttpError } from '#error';

export default class ServerHttpError extends HttpError {
  /**
   * @param {string} [message]
   * @param {ErrorOptions} [options]
   */
  constructor(message = 'Internal server error.', options = undefined) {
    super(500, message, options);
  }
}
