import type { ResponseOptions } from '#~';
import { Response } from '#response';

export default class JsonResponse extends Response {
  constructor(data: any, options: ResponseOptions = {}) {
    let { status, headers = {} } = options;

    headers['content-type'] = 'application/json';

    super(Buffer.from(JSON.stringify(data)), { status, headers });
  }
}
