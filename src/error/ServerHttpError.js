import HttpError from './HttpError.js';

export default class ServerHttpError extends HttpError {
  /**
   * @param {string} [message]
   * @param {ErrorOptions} [options]
   */
  constructor(message = undefined, options = undefined) {
    super(500, message, options);
  }
}
