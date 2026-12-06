import type { CacheStore } from "#cache";
import { now, numberOf } from "#internal/cache";

// Values kept in memory (the "array" driver), as Laravel's ArrayStore: for tests, or an app run as one process
// that may lose them when it stops.
export default class ArrayStore implements CacheStore {
  private readonly values = new Map<string, { value: string; expiresAt: number | null }>();

  async get(key: string): Promise<string | null> {
    return this.read(key);
  }

  // What's kept under a key, an expired value forgotten as it's looked for. Synchronous, so what reads and then writes (add(), increment())
  // does both before anything else can run: of two at once, one wins, as the interface says.
  private read(key: string): string | null {
    const kept = this.values.get(key);

    if(kept === undefined)
      return null;

    if(kept.expiresAt !== null && kept.expiresAt <= now()) {
      this.values.delete(key);

      return null;
    }

    return kept.value;
  }

  async put(key: string, value: string, expiresAt: number | null): Promise<void> {
    this.values.set(key, { value, expiresAt });
  }

  async add(key: string, value: string, expiresAt: number | null): Promise<boolean> {
    if(this.read(key) !== null)
      return false;

    this.values.set(key, { value, expiresAt });

    return true;
  }

  async increment(key: string, by: number): Promise<number> {
    const kept = this.read(key);
    const next = (kept === null ? 0 : numberOf(key, kept)) + by;

    const expiresAt = kept === null ? null : this.values.get(key)?.expiresAt ?? null;

    this.values.set(key, { value: String(next), expiresAt });

    return next;
  }

  async forget(key: string): Promise<boolean> {
    return this.values.delete(key);
  }

  async flush(): Promise<void> {
    this.values.clear();
  }
}

