import type { AnyModel } from "@hex-js/database";
import type { Request } from "@hex-js/http";
import type { AuthUser, Credentials } from "#auth";
import type ModelUserProvider from "#auth/ModelUserProvider";
import { fingerprintOf, isAuthUser } from "#internal/auth";

// Signing in by the session (the "session" guard, H20), as Laravel's SessionGuard, for one request: the
// signed-in user's key kept in the session (`login_{guard}`), with a fingerprint of their password hash
// (`password_hash_{guard}`), so a session signed in before the password changed is signed out when it's next
// used, as Laravel's `auth.session` does. The user is read once a request.
export default class SessionGuard {
  readonly name: string;
  readonly provider: ModelUserProvider;
  private readonly request: Request;
  private readonly rehashOnLogin: boolean;
  private loading: Promise<AuthUser | null> | null = null;

  constructor(name: string, provider: ModelUserProvider, request: Request, options: { rehashOnLogin?: boolean } = {}) {
    this.name = name;
    this.provider = provider;
    this.request = request;
    this.rehashOnLogin = options.rehashOnLogin ?? true;
  }

  // The signed-in user, or null.
  user(): Promise<AuthUser | null> {
    this.loading ??= this.fromSession();

    return this.loading;
  }

  // The signed-in user's key, or null.
  async id(): Promise<unknown> {
    return (await this.user())?.getKey() ?? null;
  }

  async check(): Promise<boolean> {
    return await this.user() !== null;
  }

  async guest(): Promise<boolean> {
    return await this.user() === null;
  }

  // Whether the credentials are someone's, without signing them in.
  async validate(credentials: Credentials): Promise<boolean> {
    const user = await this.provider.retrieveByCredentials(credentials);

    return this.provider.validateCredentials(user, credentials);
  }

  // Signs in whoever the credentials are, if they are someone's (their password hashed again first, when its
  // cost has changed): whether they were.
  async attempt(credentials: Credentials): Promise<boolean> {
    const user = await this.provider.retrieveByCredentials(credentials);

    if(!user || !await this.provider.validateCredentials(user, credentials) || !isAuthUser(user))
      return false;

    if(this.rehashOnLogin)
      await this.provider.rehashPasswordIfRequired(user, credentials);

    await this.login(user);

    return true;
  }

  // Signs the user in: the session given a new id (so one known before is worth nothing), their key and their
  // password's fingerprint kept in it.
  async login(user: AuthUser & AnyModel): Promise<void> {
    const session = this.request.session();

    session.regenerate();
    session.put(this.idKey(), keyOf(user));
    session.put(this.passwordKey(), fingerprintOf(user));
    this.loading = Promise.resolve(user);
  }

  // Signs in the user with the key: them, or null when there's none.
  async loginUsingId(id: number | string): Promise<AuthUser | null> {
    const user = await this.provider.retrieveById(id);

    if(!user || !isAuthUser(user))
      return null;

    await this.login(user);

    return user;
  }

  // Signs out: the user forgotten by the session. What else the session holds stays, as Laravel's logout()
  // leaves it; invalidate() the session too, as signing out of Ledger does.
  async logout(): Promise<void> {
    if(this.request.hasSession())
      this.request.session().forget(this.idKey(), this.passwordKey());

    this.loading = Promise.resolve(null);
  }

  // The user for this request only, the session untouched: for tests, and API tokens to come.
  setUser(user: AuthUser): void {
    this.loading = Promise.resolve(user);
  }

  // The session's key for the signed-in user's key: what the sessions table's `user_id` is read from.
  idKey() {
    return `login_${this.name}`;
  }

  private passwordKey() {
    return `password_hash_${this.name}`;
  }

  // The user the session says, while their password is the one they signed in with; a session signed in
  // with another is emptied (invalidated), its user signed out.
  private async fromSession(): Promise<AuthUser | null> {
    if(!this.request.hasSession())
      return null;

    const session = this.request.session();
    const id = session.get(this.idKey());

    if(typeof id != "number" && typeof id != "string")
      return null;

    const user = await this.provider.retrieveById(id);

    if(!user || !isAuthUser(user)) {
      session.forget(this.idKey(), this.passwordKey());

      return null;
    }

    if(session.get(this.passwordKey()) !== fingerprintOf(user)) {
      session.invalidate();

      return null;
    }

    return user;
  }
}

// A user's key, as the session keeps it.
function keyOf(user: AnyModel): number | string {
  const key = user.getKey();

  if(typeof key != "number" && typeof key != "string")
    throw new TypeError("A user's key must be a number or a string to sign them in.");

  return key;
}
