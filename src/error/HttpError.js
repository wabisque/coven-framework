/**
 * @import { HttpStatusCode } from '#~';
 */

import { STATUS_CODES } from "node:http";

import { Response } from "#response";

export default class HttpError extends Error {
  /**
   * @readonly
   * @type {HttpStatusCode}
   */
  status;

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
   * @param {HttpStatusCode} status
   * @param {string} [message = STATUS_CODES[code] ?? 'Whoops! Something went wrong.']
   * @param {ErrorOptions} [options]
   */
  constructor(
    status,
    message = STATUS_CODES[status] ?? "Whoops! Something went wrong.",
    options = undefined,
  ) {
    super(message, options);

    this.status = status;
  }

  /**
   * @returns {Response}
   */
  render() {
    this._response ??= new Response(
      Buffer.from(
        JSON.stringify({
          error: this.name,
          message: this.message,
          code: this.status,
          stack: this.stack,
          cause: this.cause,
        }),
      ),
      this.status,
      { "content-type": "application/json" },
    );

    return this._response;
  }
}
