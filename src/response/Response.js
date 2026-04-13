/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 * @import { HttpStatusCode, ResponseOptions } from '#~';
 */

import { Readable } from 'node:stream';

export default class Response {
  /**
   * @readonly
   * @type {Buffer | Readable}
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
   * @overload
   * @param {ResponseOptions} options
   * @returns {Response}
   * 
   * @overload
   * @param {Buffer | Readable} [body = Buffer.alloc(0)]
   * @param {ResponseOptions} [options = {}]
   * @returns {Response}
   * 
   * @param {[Buffer | Readable | ResponseOptions | undefined, _?: ResponseOptions ]} args
   */
  constructor(...args) {
    let body = args[0] instanceof Buffer || args[0] instanceof Readable ? args[0] : Buffer.alloc(0);
    let options = /** @type {ResponseOptions} */ (args[0] && !(args[0] instanceof Buffer || args[0] instanceof Readable) ? args[0] : (args[1] ?? {}));
    let { status = 200, headers = {} } = options;

    this.body = body;
    this.status = status;
    this.headers = headers;
  }
}
