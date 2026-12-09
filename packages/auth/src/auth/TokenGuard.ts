import type { Request } from "@coven-js/http";
import type { AuthUser } from "#auth";
import type AccessToken from "#auth/AccessToken";
import type AccessTokenRepository from "#auth/AccessTokenRepository";
import type ModelUserProvider from "#auth/ModelUserProvider";
import { isAuthUser } from "#internal/auth";

// How long since a token was last used before its `last_used_at` is written again: a busy client doesn't write a row a request.
const TOUCH_AFTER = 60_000;

// Signing in by a personal access token (the "token" guard, H66), as Laravel Sanctum's, for one request: the `Authorization: Bearer <token>` header read, the token found and its user — or no one.
// No session is touched, so a client on another domain, with no cookie and no CSRF token, is signed in by what it sends. The token and the user are read once a request.
export default class TokenGuard {
  readonly name: string;
  readonly provider: ModelUserProvider;
  readonly tokens: AccessTokenRepository;
  private readonly request: Request;
  private readonly expire: number | null;
  private loading: Promise<{ user: AuthUser; token: AccessToken | null } | null> | null = null;

  // `expire`: the minutes a token lasts from when it was made, whatever its own end — or null for as long as it says.
  constructor(name: string, provider: ModelUserProvider, tokens: AccessTokenRepository, request: Request, options: { expire?: number | null } = {}) {
    this.name = name;
    this.provider = provider;
    this.tokens = tokens;
    this.request = request;
    this.expire = options.expire ?? null;
  }

  // The user whose token the request carries, or null.
  async user(): Promise<AuthUser | null> {
    return (await this.found())?.user ?? null;
  }

  // The token the request carries — what it may do (`token.can("orders:read")`) — or null: none, one that isn't a token, or a user set for the request only (`setUser()`).
  async token(): Promise<AccessToken | null> {
    return (await this.found())?.token ?? null;
  }

  async id(): Promise<unknown> {
    return (await this.user())?.getKey() ?? null;
  }

  async check(): Promise<boolean> {
    return await this.user() !== null;
  }

  async guest(): Promise<boolean> {
    return await this.user() === null;
  }

  // The user for this request only, the token none: for tests.
  setUser(user: AuthUser): void {
    this.loading = Promise.resolve({ user, token: null });
  }

  private found() {
    this.loading ??= this.fromHeader();

    return this.loading;
  }

  private async fromHeader() {
    const header = this.request.header("authorization");
    const given = typeof header == "string" ? /^Bearer\s+(\S+)\s*$/i.exec(header)?.[1] : undefined;

    if(!given)
      return null;

    const token = await this.tokens.find(given);

    if(!token || (this.expire !== null && token.createdAt.getTime() + this.expire * 60_000 <= Date.now()))
      return null;

    const user = await this.provider.retrieveById(token.userId);

    if(!user || !isAuthUser(user))
      return null;

    if(!token.lastUsedAt || token.lastUsedAt.getTime() + TOUCH_AFTER <= Date.now())
      await this.tokens.touch(token);

    return { user, token };
  }
}
