/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 *
 * @import { HttpStatusCode } from '#~';
 * @import { ManaView } from '#mana';
 */

import { Response } from '#response';

export default class ViewResponse extends Response {
  /**
   * @param {ManaView} view
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers = {}]
   */
  constructor(view, status = undefined, headers = {}) {
    headers['content-type'] = 'text/html';

    super(Buffer.from(view.html), status, headers);
  }
}
