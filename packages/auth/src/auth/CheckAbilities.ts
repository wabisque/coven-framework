import type { Request, Response } from "@coven-js/http";
import type { Next } from "@coven-js/routing";
import type AuthManager from "#auth/AuthManager";
import AuthenticationError from "#auth/AuthenticationError";
import AuthorisationError from "#auth/AuthorisationError";

// The `abilities` middleware (H66), as Sanctum's CheckAbilities: a route whose token may do all of what's named (`abilities:orders:read,orders:write`) — 403 if it can't, 401 with no user. After `auth:<token guard>`.
// A request signed in by the session isn't a token's, and may do anything (it's the app's own page).
export default class CheckAbilities {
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

      if(!token || !abilities.every(ability => token.can(ability)))
        throw new AuthorisationError("Invalid ability provided.");
    }

    return next(request);
  }
}
