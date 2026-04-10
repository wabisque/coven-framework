/**
 * @import { ManaTemplateOptions, ResponseOptions } from '#~';
 */

import { ManaEngine } from '#mana';
import { Response } from '#response';
import { getApp } from '#internal/app.js';

export default class ViewResponse extends Response {
  /**
   * @param {string} source
   * @param {ManaTemplateOptions & ResponseOptions} [options = {}]
   */
  constructor(source, options = {}) {
    let { data, raw, status = 200, headers = {} } = options;

    const view = getApp().make(ManaEngine).render(source, { data, raw });

    headers['content-type'] = 'text/html';

    super(Buffer.from(view.output), { status, headers });
  }
}
