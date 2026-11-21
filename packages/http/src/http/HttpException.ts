import { STATUS_CODES } from "node:http";
import type { HttpExceptionOptions } from "#http";

// An error that is an HTTP response (H5, ahead of it): its status, a message the client may see, and
// headers to send with it. `throw new HttpException(404)` answers "Not Found"; the kernel renders it as
// `{ message }` in JSON. Any other error is a 500 whose details the client never sees.
export default class HttpException extends Error {
  override name = "HttpException";
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;

  constructor(status: number, message = STATUS_CODES[status] ?? "Error", options: HttpExceptionOptions = {}) {
    super(message);
    this.status = status;
    this.headers = options.headers ?? {};
  }
}
