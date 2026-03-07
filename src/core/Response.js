/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 * 
 * @import { HttpStatusCode } from '#~';
 */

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
}
