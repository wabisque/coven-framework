/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 * 
 * @import { HttpStatusCode } from '#~/index.js';
 */

import { toBuffer } from '#util/helpers.js';

export default class Response {
  /**
   * @readonly
   * @type {HttpStatusCode}
   */
  code;
  /**
   * @private
   * @readonly
   * @type {Buffer}
   */
  _body;
  /**
   * @private
   * @readonly
   * @type {OutgoingHttpHeaders}
   */
  _headers;

  /**
   * @readonly
   * @type {Buffer}
   */
  get body() {
    return Buffer.from(this._body);
  }

  /**
   * @readonly
   * @type {OutgoingHttpHeaders}
   */
  get headers() {
    return { ...this._headers };
  }

  /**
   * @param {*} [body = null]
   * @param {HttpStatusCode} [code = 200]
   * @param {OutgoingHttpHeaders} [headers]
   */
  constructor(body = null, code = 200, headers = undefined) {
    this._body = toBuffer(body);
    this.code = code;
    this._headers = {
      ...headers,
      'content-length': this.body.byteLength,
      'content-type': typeof body == 'string' || body instanceof Buffer
        ? 'text/plain'
        : 'application/json',
    };
  }
}
