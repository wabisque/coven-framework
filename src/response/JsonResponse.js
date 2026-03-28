/**
 * @import { ResponseOptions } from '#~';
 */

import { Response } from '#response';

export default class JsonResponse extends Response {
  /**
   * @param {*} [data = null]
   * @param {ResponseOptions} [options = {}]
   */
  constructor(data = null, options = {}) {
    let { status, headers = {} } = options;

    headers['content-type'] = 'application/json';

    super(Buffer.from(JSON.stringify(data)), { status, headers });
  }
}
