
import type { ResponseOptions } from '#!';
import { ManaView } from '#mana';
import { Response } from '#response';

export default class GenericResponse extends Response {
  constructor(body: any, options: ResponseOptions = {}) {
    let { status, headers = {} } = options;
    let buffer: Buffer | null = null;

    if (body instanceof Buffer)
      buffer = body;
    else if (body instanceof ManaView) {
      buffer = Buffer.from(body.output);
      headers['content-type'] = 'text/html';
    } else if (typeof body == 'string') {
      buffer = Buffer.from(body);
      headers['content-type'] = 'text/string';
    } else {
      try {
        buffer = Buffer.from(JSON.stringify(body));
        headers['content-type'] = 'application/json';
      } catch {
        buffer = Buffer.from(String(body));
        headers['content-type'] = 'text/plain';
      }
    }

    super(buffer, { status, headers });
  }
}
