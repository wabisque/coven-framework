import type Session from "#session/Session";

export { default as ArraySessionHandler } from "#session/ArraySessionHandler";
export { default as DatabaseSessionHandler } from "#session/DatabaseSessionHandler";
export { default as Session } from "#session/Session";
export { default as SessionManager } from "#session/SessionManager";
export { default as SessionServiceProvider } from "#session/SessionServiceProvider";
export { default as StartSession } from "#session/StartSession";
export { default as ValidateCsrfToken } from "#session/ValidateCsrfToken";

declare module "@coven-js/http" {
  // A request's session(), once StartSession has started it.
  interface RequestServices {
    session: Session;
  }
}

// What an app keeps in its sessions, declared as CovenConfig is (`declare module "@coven-js/coven" { interface
// CovenSession { cart: number[] } }`): a key it declares is read and written as its type, any other as
// `unknown`. Sessions are kept as JSON, so a value is what JSON gives back — no dates, maps or classes.
export interface CovenSession {}

// What a key holds: its declared type, or `unknown`.
export type SessionValue<TKey extends string> = TKey extends keyof CovenSession ? CovenSession[TKey] : unknown;

// Sessions, as `config/session.ts` gives them (H16), each setting Laravel's `config/session.php`'s:
// - `driver`: where sessions are kept — "database" (the `table` on the `connection`, the default one unless
//   named), or "array", in memory, for tests;
// - `lifetime`: the minutes a session lasts unused (120), and `expireOnClose`, whether its cookie goes when the
//   browser closes;
// - `absoluteLifetime`: the minutes a session may last in all, however busy (none unless said), as OWASP asks of one that holds a sign-in;
// - `lottery`: the chances a request clears out expired sessions (2 in 100);
// - `cookie`, `path`, `domain`, `secure`, `httpOnly`, `sameSite`: the session cookie's.
export interface SessionConfig {
  driver: "database" | "array";
  lifetime: number;
  absoluteLifetime: number | null;
  expireOnClose: boolean;
  connection: string | null;
  table: string;
  lottery: readonly [number, number];
  cookie: string;
  path: string;
  domain: string | null;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "lax" | "strict" | "none";
}

// Where sessions are kept: each one's data as text, by its id, with who and what it's for.
export interface SessionHandler {
  // A session's data, or null when there's none, or it has expired.
  read(id: string): Promise<string | null>;
  write(id: string, payload: string, meta: SessionMeta): Promise<void>;
  destroy(id: string): Promise<void>;
  // Ends every session a user has (H56), the one with this id apart: a password changed, an account disabled. A handler without it can't end a user's
  // sessions, and `endUserSessions()` says so.
  destroyForUser?(userId: number | string, except?: string): Promise<void>;
  // Clears out the sessions unused for longer than `lifetime` seconds.
  gc(lifetime: number): Promise<void>;
}

// What's kept beside a session's data: the signed-in user's id (set by authentication), and the request's
// IP address and user agent — so an app can list someone's sessions, or end them.
export interface SessionMeta {
  userId: number | string | null;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface ValidateCsrfTokenOptions {
  // Paths whose requests aren't checked, as Laravel's `except`: a whole path, or one ending in `*` for those
  // starting with what's before it (`/webhooks/*`).
  except?: readonly string[];
}
