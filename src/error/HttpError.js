/**
 * @import { HttpStatusCode } from '#~';
 */

import { STATUS_CODES } from 'node:http';

export default class HttpError extends Error {
  /**
   * @readonly
   * @type {HttpStatusCode}
   */
  status;

  /**
   * @readonly
   * @type {string}
   */
  get name() {
    return this.constructor.name;
  }

  /**
   * @param {HttpStatusCode} status
   * @param {string} [message = STATUS_CODES[code] ?? 'Whoops! Something went wrong.']
   * @param {ErrorOptions} [options]
   */
  constructor(status, message = STATUS_CODES[status] ?? 'Whoops! Something went wrong.', options = undefined) {
    super(message, options);

    this.status = status;

    Error.captureStackTrace(this, new.target);
  }
}
