/**
 * @import { ResponseOptions } from '#~';
 * @import { ManaView } from '#mana';
 */

import { Response } from '#response';

export default class ViewResponse extends Response {
  /**
   * @param {ManaView} view
   * @param {ResponseOptions} [options = {}]
   */
  constructor(view, options = {}) {
    let { status = 200, headers = {} } = options;

    headers['content-type'] = 'text/html';

    super(Buffer.from(view.output), { status, headers });
  }
}
