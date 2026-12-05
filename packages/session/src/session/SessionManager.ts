import { randomInt } from "node:crypto";
import type { CookieOptions, Request } from "@coven-js/http";
import type { SessionColumns, SessionConfig, SessionHandler } from "#session";
import Session from "#session/Session";
import { attributesOf, columnsOf, cookieOptionsOf, randomString, SESSION_ID } from "#internal/session";

// An app's sessions (H16): its configuration and where sessions are kept, from which StartSession starts and
// saves each request's. Bound by SessionServiceProvider.
export default class SessionManager {
  readonly config: SessionConfig;
  readonly handler: SessionHandler;
  // Who a session is for, which authentication says, kept beside it (`user_id`).
  private userIdResolver: ((session: Session) => number | string | null) | null = null;

  // What else a session's row holds, which the app says: its tenant's id, say (`school_id`).
  private columnsResolver: ((session: Session, request: Request) => SessionColumns) | null = null;

  constructor(config: SessionConfig, handler: SessionHandler) {
    this.config = config;
    this.handler = handler;
  }

  // The session a cookie's id names, or a new one, with a new id, when there's none under it — an id the app
  // didn't give, or one that has expired, is never taken up.
  async load(id: string | undefined): Promise<Session> {
    const payload = id !== undefined && SESSION_ID.test(id) ? await this.handler.read(id) : null;

    return payload === null
      ? new Session(randomString(40), {}, this.handler)
      : new Session(id ?? randomString(40), attributesOf(payload), this.handler);
  }

  // Saves a request's session, with the user it's for, and the request's IP address and user agent.
  async save(session: Session, request: Request): Promise<void> {
    const userAgent = request.header("user-agent");

    await session.save({
      userId: this.userIdResolver?.(session) ?? null,
      ipAddress: request.ip() ?? null,
      userAgent: typeof userAgent == "string" ? userAgent : null,
      columns: this.columnsResolver ? columnsOf(this.columnsResolver(session, request)) : {},
    });
  }

  // Says who a session is for when it's saved: authentication's, which keeps the signed-in user's id in it.
  resolveUserIdWith(resolver: (session: Session) => number | string | null): void {
    this.userIdResolver = resolver;
  }

  // Says what else is written to a session's row beside its own columns, by the columns' values — for every
  // session, an anonymous one before sign-in too, so the table's columns for it must allow null:
  // `manager.resolveColumnsWith((session) => ({ school_id: session.get("school_id") }))`. A column the driver
  // writes itself (`id`, `user_id`, `payload`…) can't be named. The database driver writes them; the array
  // driver has no columns to.
  resolveColumnsWith(resolver: (session: Session, request: Request) => SessionColumns): void {
    this.columnsResolver = resolver;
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
