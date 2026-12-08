import type { Request, Response } from "@coven-js/http";
import { setRequestSession } from "@coven-js/http/internal/http";
import type { Next } from "@coven-js/routing";
import type SessionManager from "#session/SessionManager";
import { isTokenRequest } from "#internal/session";

// Middleware starting a request's session (H16), as Laravel's StartSession: the one its cookie names, or a new
// one, given to the request (`request.session()`) before the route, then saved, its cookie sent with the
// response — an error's too, since the error handler answers inside the middleware. Expired sessions are
// cleared out now and then. An API client's request — a bearer token, no session cookie (H66) — is passed on with
// no session: nothing is read or written, so a token client doesn't make a row of the sessions table a request.
export default class StartSession {
  private readonly manager: SessionManager;

  constructor(manager: SessionManager) {
    this.manager = manager;
  }

  async handle(request: Request, next: Next): Promise<Response> {
    const { cookie } = this.manager.config;

    if(isTokenRequest(request, cookie))
      return next(request);

    const session = await this.manager.load(request.cookie(cookie));

    setRequestSession(request, session);

    const response = await next(request);

    await this.manager.save(session, request);
    response.cookie(cookie, session.id, this.manager.cookieOptions());
    await this.manager.collectGarbage();

    return response;
  }
}
