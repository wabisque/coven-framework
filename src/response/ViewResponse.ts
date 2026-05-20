import type { ManaTemplateOptions, ResponseOptions } from '#!';
import { getApp } from '#internal/app.js';
import { ManaEngine } from '#mana';
import { Response } from '#response';

export default class ViewResponse extends Response {
  constructor(source: string, options: ManaTemplateOptions & ResponseOptions = {}) {
    let { data, raw, status, headers = {} } = options;

    const view = getApp().make(ManaEngine).render(source, { data, raw });

    headers['content-type'] = 'text/html';

    super(Buffer.from(view.output), { status, headers });
  }
}
