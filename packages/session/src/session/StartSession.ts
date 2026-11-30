import type { Request, Response } from "@coven-js/http";
import { setRequestSession } from "@coven-js/http/internal/http";
import type { Next } from "@coven-js/routing";
import type SessionManager from "#session/SessionManager";

// Middleware starting a request's session (H16), as Laravel's StartSession: the one its cookie names, or a new
// one, given to the request (`request.session()`) before the route, then saved, its cookie sent with the
// response — an error's too, since the error handler answers inside the middleware. Expired sessions are
// cleared out now and then.
export default class StartSession {
  private readonly manager: SessionManager;

  constructor(manager: SessionManager) {
    this.manager = manager;
  }

  async handle(request: Request, next: Next): Promise<Response> {
    const { cookie } = this.manager.config;
    const session = await this.manager.load(request.cookie(cookie));

    setRequestSession(request, session);

    const response = await next(request);

    await this.manager.save(session, request);
    response.cookie(cookie, session.id, this.manager.cookieOptions());
    await this.manager.collectGarbage();

    return response;
  }
}
