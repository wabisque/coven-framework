import type { Request, Response } from "@hex-js/http";
import { HttpError } from "@hex-js/http";
import type { Next } from "@hex-js/routing";
import type { ValidateCsrfTokenOptions } from "#session";
import type SessionManager from "#session/SessionManager";
import { excepted, requestToken, sameToken } from "#internal/session";

// The methods that only read, which CSRF can't misuse.
const READING = ["GET", "HEAD", "OPTIONS"];

// Middleware refusing a request another site made a signed-in browser send (CSRF, H17), as Laravel's
// ValidateCsrfToken: a request that changes something must send its session's token — the `_token` input, or
// the X-CSRF-TOKEN or X-XSRF-TOKEN header — or it's answered 419. Every response sends the token as the
// XSRF-TOKEN cookie, which JavaScript on the app's own pages can read and copy into X-XSRF-TOKEN (axios does
// so by itself), and another site can't. It runs after StartSession.
export default class ValidateCsrfToken {
  private readonly manager: SessionManager;
  private readonly except: readonly string[];

  constructor(manager: SessionManager, options: ValidateCsrfTokenOptions = {}) {
    this.manager = manager;
    this.except = options.except ?? [];
  }

  async handle(request: Request, next: Next): Promise<Response> {
    const session = request.session();
    const given = requestToken(request);

    if(!READING.includes(request.method.toUpperCase()) && !excepted(request.path, this.except)
      && (given === null || !sameToken(given, session.token())))
      throw new HttpError(419, "CSRF token mismatch.");

    const response = await next(request);

    return response.cookie("XSRF-TOKEN", session.token(), { ...this.manager.cookieOptions(), httpOnly: false });
  }
}
