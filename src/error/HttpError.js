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
   * @param {HttpStatusCode} status
   * @param {string} [message = STATUS_CODES[code] ?? 'Whoops! Something went wrong.']
   * @param {ErrorOptions} [options]
   */
  constructor(status, message = STATUS_CODES[status] ?? 'Whoops! Something went wrong.', options = undefined) {
    super(message, options);

    this.status = status;
    
    this.name = new.target.name;

    Error.captureStackTrace(this, new.target);
  }
}
