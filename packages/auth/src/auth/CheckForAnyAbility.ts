import type { Request, Response } from "@coven-js/http";
import type { Next } from "@coven-js/routing";
import type AuthManager from "#auth/AuthManager";
import AuthenticationError from "#auth/AuthenticationError";
import AuthorisationError from "#auth/AuthorisationError";

// The `ability` middleware (H66), as Sanctum's CheckForAnyAbility: a route whose token may do any one of what's named (`ability:orders:read,orders:write`) — 403 if it can't do one, 401 with no user.
// After `auth:<token guard>`. A request signed in by the session may do anything.
export default class CheckForAnyAbility {
  private readonly auth: AuthManager;

  constructor(auth: AuthManager) {
    this.auth = auth;
  }

  async handle(request: Request, next: Next, ...abilities: string[]): Promise<Response> {
    const guard = this.auth.guard();

    if(!await guard.check())
      throw new AuthenticationError([guard.name]);

    if("token" in guard) {
      const token = await guard.token();

      if(!token || !abilities.some(ability => token.can(ability)))
        throw new AuthorisationError("Invalid ability provided.");
    }

    return next(request);
  }
}
