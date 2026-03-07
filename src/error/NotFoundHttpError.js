import HttpError from '#error/HttpError.js';

export default class NotFoundHttpError extends HttpError {
  /**
   * @param {string} [message]
   * @param {ErrorOptions} [options]
   */
  constructor(message = undefined, options = undefined) {
    super(404, message, options);
  }
}
