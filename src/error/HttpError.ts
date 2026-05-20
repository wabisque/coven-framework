import { STATUS_CODES } from 'node:http';
import type { HttpStatusCode } from '#!';

export default class HttpError extends Error {
  readonly status: HttpStatusCode;

  constructor(status: HttpStatusCode, message: string = STATUS_CODES[status] ?? 'Whoops! Something went wrong.', options?: ErrorOptions) {
    super(message, options);

    Error.captureStackTrace(this, new.target);

    this.status = status;

    this.name = new.target.name;
  }
}
