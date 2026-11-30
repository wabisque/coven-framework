import type { Request, Response } from "@coven-js/http";
import type { Next } from "@coven-js/routing";
import type AuthManager from "#auth/AuthManager";
import AuthenticationError from "#auth/AuthenticationError";

// The `auth` middleware (H20), as Laravel's Authenticate: a route only for a signed-in user — by the default
// guard, or any of those named (`auth:web`), the first that has one becoming the request's default — or
// 401, "Unauthenticated.".
export default class Authenticate {
  private readonly auth: AuthManager;

  constructor(auth: AuthManager) {
    this.auth = auth;
  }

  async handle(request: Request, next: Next, ...guards: string[]): Promise<Response> {
    const names = guards.length ? guards : [this.auth.config.defaults.guard];

    for(const name of names)
      if(await this.auth.guard(name).check()) {
        this.auth.shouldUse(name);

        return next(request);
      }

    throw new AuthenticationError(names);
  }
}
