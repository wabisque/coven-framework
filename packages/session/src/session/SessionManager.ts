import { randomInt } from "node:crypto";
import type { CookieOptions, Request } from "@coven-js/http";
import type { SessionConfig, SessionHandler } from "#session";
import Session from "#session/Session";
import { attributesOf, cookieOptionsOf, now, randomString, SESSION_ID, STARTED_AT } from "#internal/session";

// An app's sessions (H16): its configuration and where sessions are kept, from which StartSession starts and
// saves each request's. Bound by SessionServiceProvider.
export default class SessionManager {
  readonly config: SessionConfig;
  readonly handler: SessionHandler;
  // Who a session is for, which authentication says, kept beside it (`user_id`).
  private userIdResolver: ((session: Session) => number | string | null) | null = null;

  constructor(config: SessionConfig, handler: SessionHandler) {
    this.config = config;
    this.handler = handler;
  }

  // The session a cookie's id names, or a new one, with a new id, when there's none under it — an id the app
  // didn't give, or one that has expired, is never taken up.
  async load(id: string | undefined): Promise<Session> {
    const payload = id !== undefined && SESSION_ID.test(id) ? await this.handler.read(id) : null;

    if(payload === null)
      return this.begin();

    const attributes = attributesOf(payload);
    const started = attributes[STARTED_AT];
    const limit = this.config.absoluteLifetime;

    if(limit !== null && typeof started == "number" && started + limit * 60 <= now()) {
      await this.handler.destroy(id ?? "");

      return this.begin();
    }

    // A session from before it was stamped begins its absolute lifetime now.
    return new Session(id ?? randomString(40), typeof started == "number" ? attributes : { ...attributes, [STARTED_AT]: now() }, this.handler);
  }

  // Ends every session a user has (H56) — a password changed, an account disabled, a device lost — the one with an id given apart, so a user
  // changing their password can stay signed in where they are.
  async endUserSessions(userId: number | string, except?: string): Promise<void> {
    if(!this.handler.destroyForUser)
      throw new Error("This session handler can't end a user's sessions: give it a destroyForUser(userId, except?).");

    await this.handler.destroyForUser(userId, except);
  }

  private begin(): Session {
    return new Session(randomString(40), { [STARTED_AT]: now() }, this.handler);
  }

  // Saves a request's session, with the user it's for, and the request's IP address and user agent.
  async save(session: Session, request: Request): Promise<void> {
    const userAgent = request.header("user-agent");

    await session.save({
      userId: this.userIdResolver?.(session) ?? null,
      ipAddress: request.ip() ?? null,
      userAgent: typeof userAgent == "string" ? userAgent : null,
    });
  }

  // Says who a session is for when it's saved: authentication's, which keeps the signed-in user's id in it.
  resolveUserIdWith(resolver: (session: Session) => number | string | null): void {
    this.userIdResolver = resolver;
  }

  // The session cookie's options (see SessionConfig).
  cookieOptions(): CookieOptions {
    return cookieOptionsOf(this.config);
  }

  // Clears out expired sessions, on the lottery's chances (2 in 100 unless said), as Laravel does after a
  // request.
  async collectGarbage(): Promise<void> {
    const [wins, out] = this.config.lottery;

    if(randomInt(out) < wins)
      await this.handler.gc(this.config.lifetime * 60);
  }
}
