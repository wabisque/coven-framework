/**
 * @import { HttpStatusCode } from '#~/index.js';
 */

import { STATUS_CODES } from 'node:http';

import Response from '#core/Response.js';

export default class HttpError extends Error {
  /**
   * @readonly
   * @type {HttpStatusCode}
   */
  code;
  /**
   * @private
   * @type {Response | undefined}
   */
  _response;

  /**
   * @readonly
   * @type {string}
   */
  get name() {
    return this.constructor.name;
  }

  /**
   * @param {HttpStatusCode} code
   * @param {string} [message = STATUS_CODES[code] ?? 'Whoops! Something went wrong.']
   * @param {ErrorOptions} [options]
   */
  constructor(code, message = STATUS_CODES[code] ?? 'Whoops! Something went wrong.', options = undefined) {
    super(message, options);

    this.code = code;
  }

  /**
   * @returns {Response}
   */
  render() {
    return this._response ??= new Response(
      {
        error: this.name,
        message: this.message,
        code: this.code,
        stack: this.stack,
        cause: this.cause,
      },
      this.code,
      { 'content-type': 'application/json' },
    );
  }
}
