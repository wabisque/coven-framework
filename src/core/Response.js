/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 * 
 * @import { HttpStatusCode } from '#~';
 */

import { toBuffer } from '#util';

export default class Response {
  /**
   * @readonly
   * @type {Buffer}
   */
  body;
  /**
   * @readonly
   * @type {OutgoingHttpHeaders}
   */
  headers;
  /**
   * @readonly
   * @type {HttpStatusCode}
   */
  status;

  /**
   * @param {Buffer} [body = Buffer.alloc(0)]
   * @param {HttpStatusCode} [status = 200]
   * @param {OutgoingHttpHeaders} [headers = {}]
   */
  constructor(body = Buffer.alloc(0), status = 200, headers = {}) {
    this.body = body;
    this.status = status;
    this.headers = headers;

    this.headers['content-length'] ??= this.body.byteLength;
  }

  /**
   * @param {*} [body = null]
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers = {}]
   */
  static from(body = null, status = undefined, headers = {}) {
    const buffer = toBuffer(body);

    headers['content-length'] = buffer.length;
    headers['content-type'] = typeof body == 'string' || body instanceof Buffer ? 'text/plain' : 'application/json';

    return new Response(buffer, status, headers);
  }
}
