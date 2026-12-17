import type { AuthUser } from "#auth";
import type AccessToken from "#auth/AccessToken";
import { keyOf, manager } from "#internal/auth";

// What making a token gives back: the token, and its text — the one time the secret is known, so it's for the client to keep.
export interface NewAccessToken {
  token: AccessToken;
  plainText: string;
}

// Personal access tokens (H66), as Laravel Sanctum's `createToken()` and `currentAccessToken()`, for the request being answered and the token guard of `config/auth.ts` (the first, or the one
// named with `guard`). It's the app's own endpoint that makes one — `const { plainText } = await Token.create(user, "phone")` — after whatever proves who the client is.
//   Token.create(user, name, { abilities, expiresAt, attributes })   a new token, for the user; `attributes` are columns of its own that the app added to the table (`{ school_id: 3 }`)
//   Token.current()                                       the token the request carries (null for a session's request), its `attributes` among what it has
//   Token.can("orders:read")                              whether it may — true for a request signed in by the session, which is the app's own page
//   Token.for(user)                                       the user's tokens, the newest first
//   Token.revoke(user, id) / Token.revokeAll(user)        take one, or all of them, back
export default class Token {
  static async create(user: AuthUser, name: string, options: { abilities?: readonly string[]; expiresAt?: Date | null; attributes?: Readonly<Record<string, unknown>>; guard?: string } = {}): Promise<NewAccessToken> {
    return manager().tokenGuard(options.guard).tokens.create(keyOf(user), name, options.abilities ?? ["*"], options.expiresAt ?? null, options.attributes);
  }

  static async current(guard?: string): Promise<AccessToken | null> {
    return manager().tokenGuard(guard).token();
  }

  // Whether the request's token may — or the request is a session's, whose user is the app's own page and may do anything.
  static async can(ability: string): Promise<boolean> {
    const guard = manager().guard();

    if(!("token" in guard))
      return guard.check();

    return (await guard.token())?.can(ability) ?? false;
  }

  static for(user: AuthUser, guard?: string): Promise<AccessToken[]> {
    return manager().tokenGuard(guard).tokens.forUser(keyOf(user));
  }

  // Takes one of the user's tokens back: whether there was one.
  static revoke(user: AuthUser, id: number, guard?: string): Promise<boolean> {
    return manager().tokenGuard(guard).tokens.revoke(keyOf(user), id);
  }

  // Takes all of the user's tokens back: how many.
  static revokeAll(user: AuthUser, guard?: string): Promise<number> {
    return manager().tokenGuard(guard).tokens.revokeAll(keyOf(user));
  }
}
