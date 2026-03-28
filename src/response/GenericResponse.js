/**
 * @import { ResponseOptions } from '#~';
 */

import { ManaView } from '#mana';
import { Response } from '#response';

export default class GenericResponse extends Response {
  /**
   * @param {*} [data = null]
   * @param {ResponseOptions} [options = {}]
   */
  constructor(data = null, options = {}) {
    let { status, headers = {} } = options;
    let buffer;

    if (data instanceof Buffer)
      buffer = data;
    else if (data instanceof ManaView) {
      buffer = Buffer.from(data.output);
      headers['content-type'] = 'text/html';
    } else if (typeof data == 'string') {
      buffer = Buffer.from(data);
      headers['content-type'] = 'text/string';
    } else {
      try {
        buffer = Buffer.from(JSON.stringify(data));
        headers['content-type'] = 'application/json';
      } catch {
        buffer = Buffer.from(String(data));
        headers['content-type'] = 'text/plain';
      }
    }

    super(buffer, { status, headers });
  }
}
