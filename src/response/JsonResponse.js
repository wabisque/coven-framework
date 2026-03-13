/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 *
 * @import { HttpStatusCode } from '#~';
 */

import { Response } from '#response';

export default class JsonResponse extends Response {
  /**
   * @param {*} [data = null]
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers = {}]
   */
  constructor(data = null, status = undefined, headers = {}) {
    headers['content-type'] = 'application/json';

    super(Buffer.from(JSON.stringify(data)), status, headers);
  }
}
