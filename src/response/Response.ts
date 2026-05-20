import { type OutgoingHttpHeaders } from 'node:http';
import { Readable } from 'node:stream';
import type { HttpStatusCode, ResponseOptions } from '#!';

export default class Response {
  readonly body: Buffer | Readable;
  readonly headers: OutgoingHttpHeaders;
  readonly status: HttpStatusCode;

  constructor(options?: ResponseOptions);
  constructor(body: Buffer | Readable | null, options?: ResponseOptions);
  constructor(optionsOrBody?: ResponseOptions | Buffer | Readable | null, options?: ResponseOptions) {
    let body = Buffer.isBuffer(optionsOrBody) || optionsOrBody instanceof Readable
      ? optionsOrBody
      : Buffer.alloc(0);

    if (!Buffer.isBuffer(optionsOrBody) && !(optionsOrBody instanceof Readable) && optionsOrBody !== null)
      options = optionsOrBody ?? {};
    else
      options ??= {};

    let { status = 200, headers = {} } = options;

    this.body = body;
    this.status = status;
    this.headers = headers;
  }
}
