import type { HexSession, SessionHandler, SessionMeta, SessionValue } from "#session";
import { isSessionValue, randomString } from "#internal/session";

// A session (H16), as Laravel's: what's kept for one browser between its requests, by an id its cookie holds.
// StartSession starts it before the route, `request.session()` reads it, and it's saved after. Its values are
// kept as JSON, typed by what HexSession declares.
export default class Session {
  private currentId: string;
  // The id regenerate() or invalidate() gave up, whose data save() removes.
  private retiredId: string | null = null;
  private attributes: Record<string, unknown>;
  private readonly handler: SessionHandler;

  constructor(id: string, attributes: Readonly<Record<string, unknown>>, handler: SessionHandler) {
    this.currentId = id;
    this.attributes = copyOf(attributes);
    this.handler = handler;
  }

  // Its id, which its cookie holds: 40 letters and digits.
  get id(): string {
    return this.currentId;
  }

  // A value, or the fallback when there's none.
  get<TKey extends string>(key: TKey): SessionValue<TKey> | undefined;
  get<TKey extends string, TFallback>(key: TKey, fallback: TFallback): SessionValue<TKey> | TFallback;
  get(key: string, fallback?: unknown): unknown {
    const value = this.attributes[key];

    return value === undefined || !isSessionValue(key, value) ? fallback : value;
  }

  // Keeps a value, or several (`put({ cart: [], step: 2 })`).
  put<TKey extends string>(key: TKey, value: SessionValue<TKey>): void;
  put(values: { readonly [TKey in keyof HexSession]?: HexSession[TKey] } & Readonly<Record<string, unknown>>): void;
  put(key: string | Readonly<Record<string, unknown>>, value?: unknown): void {
    const values = typeof key == "string" ? { [key]: value } : key;

    for(const [name, each] of Object.entries(values))
      if(name != "__proto__")
        this.attributes[name] = each;
  }

  // Whether it holds a value other than null for the key, as Laravel's has().
  has(key: string): boolean {
    return this.attributes[key] != null;
  }

  // Whether it holds the key at all, even as null.
  exists(key: string): boolean {
    return Object.hasOwn(this.attributes, key);
  }

  // A value, removed.
  pull<TKey extends string>(key: TKey): SessionValue<TKey> | undefined;
  pull<TKey extends string, TFallback>(key: TKey, fallback: TFallback): SessionValue<TKey> | TFallback;
  pull(key: string, fallback?: unknown): unknown {
    const value = this.get(key, fallback);

    this.forget(key);

    return value;
  }

  forget(...keys: readonly string[]): void {
    for(const key of keys)
      Reflect.deleteProperty(this.attributes, key);
  }

  // Everything it holds, its CSRF token (`_token`) and what authentication keeps included.
  all(): Readonly<Record<string, unknown>> {
    return copyOf(this.attributes);
  }

  // Removes everything it holds.
  flush(): void {
    this.attributes = copyOf({});
  }

  // Its CSRF token (H17), made the first time it's asked for: what ValidateCsrfToken compares a request's
  // with, and sends as the XSRF-TOKEN cookie.
  token(): string {
    const token = this.attributes._token;

    return typeof token == "string" ? token : this.regenerateToken();
  }

  regenerateToken(): string {
    const token = randomString(40);

    this.attributes._token = token;

    return token;
  }

  // Gives it a new id, keeping what it holds, and removes it under the old one once it's saved: done when
  // someone signs in, so an id someone else knew before (session fixation) is worth nothing after.
  regenerate(): void {
    this.retiredId ??= this.currentId;
    this.currentId = randomString(40);
  }

  // Empties it and gives it a new id, removing the old one, with a new CSRF token: done when someone signs out.
  invalidate(): void {
    this.flush();
    this.regenerate();
    this.regenerateToken();
  }

  // Writes it where sessions are kept, removing it under an id it gave up. StartSession saves each request's.
  async save(meta: SessionMeta): Promise<void> {
    if(this.retiredId !== null) {
      await this.handler.destroy(this.retiredId);
      this.retiredId = null;
    }

    await this.handler.write(this.currentId, JSON.stringify(this.attributes), meta);
  }
}

// A record without a prototype, so a key like `constructor` is only ever its own.
function copyOf(values: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const copy: Record<string, unknown> = Object.create(null);

  for(const [key, value] of Object.entries(values))
    if(key != "__proto__")
      copy[key] = value;

  return copy;
}
