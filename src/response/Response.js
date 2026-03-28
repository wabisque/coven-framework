/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 * @import { HttpStatusCode, ResponseOptions } from '#~';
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
   * @param {ResponseOptions} [options = {}]
   */
  constructor(body = Buffer.alloc(0), options = {}) {
    let { status = 200, headers = {} } = options;

    this.body = body;
    this.status = status;
    this.headers = headers;

    this.headers['content-length'] ??= this.body.byteLength;
  }
}
