import type { Request, Response } from "@coven-js/http";
import { HttpError } from "@coven-js/http";
import type { Next } from "@coven-js/routing";
import type AuthManager from "#auth/AuthManager";

// The `guest` middleware (H20): a route only for someone not signed in — signing in, registering — by the
// default guard or those named. Laravel's redirects a signed-in user away; Coven answers JSON, so it's 409,
// "You're already signed in.".
export default class EnsureGuest {
  private readonly auth: AuthManager;

  constructor(auth: AuthManager) {
    this.auth = auth;
  }

  async handle(request: Request, next: Next, ...guards: string[]): Promise<Response> {
    for(const name of guards.length ? guards : [this.auth.config.defaults.guard])
      if(await this.auth.guard(name).check())
        throw new HttpError(409, "You're already signed in.");

    return next(request);
  }
}
