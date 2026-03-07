/**
 * @import { OutgoingHttpHeader, OutgoingHttpHeaders } from 'node:http';
 * 
 * @import { HttpStatusCode } from '#~';
 */

import { clone, toBuffer } from '#util/helpers.js';

export default class Response {
  /**
   * @private
   * @readonly
   * @type {Readonly<Buffer>}
   */
  body;
  /**
   * @readonly
   * @type {HttpStatusCode}
   */
  status;

  /**
   * @private
   * @readonly
   * @type {OutgoingHttpHeaders}
   */
  _headers;

  /**
   * @readonly
   * @type {OutgoingHttpHeaders}
   */
  get headers() {
    return clone(this._headers);
  }

  /**
   * @param {Buffer} [body = Buffer.alloc(0)]
   * @param {HttpStatusCode} [status = 200]
   * @param {OutgoingHttpHeaders} [headers = {}]
   */
  constructor(body = Buffer.alloc(0), status = 200, headers = undefined) {
    this.body = body;
    this.status = status;
    this._headers = clone(headers) ?? {};

    this._headers['content-length'] ??= this.body.byteLength;
  }

  /**
   * @param {string} name
   * @returns {OutgoingHttpHeader?}
   */
  getHeader(name) {
    return clone(this._headers[name.toLowerCase()]) ?? null;
  }

  /**
   * @param  {[name: string, ...others: string[]]} names
   * @returns {void}
   */
  removeHeaders(...names) {
    for (const name of names)
      delete this._headers[name.toLowerCase()];
  }

  /**
   * @param {string} name
   * @param {[value: string | number, ...others: (string | number)[]]} values
   * @returns {void}
   */
  setHeader(name, ...values) {
    this._headers[name.toLowerCase()] = /** @type {OutgoingHttpHeader} */ (values.length == 1 ? values[0] : values);
  }
}
