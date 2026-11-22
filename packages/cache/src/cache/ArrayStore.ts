import type { CacheStore } from "#cache";
import { now, numberOf } from "#internal/cache";

// Values kept in memory (the "array" driver), as Laravel's ArrayStore: for tests, or an app run as one process
// that may lose them when it stops.
export default class ArrayStore implements CacheStore {
  private readonly values = new Map<string, { value: string; expiresAt: number | null }>();

  async get(key: string): Promise<string | null> {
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
    if(await this.get(key) !== null)
      return false;

    await this.put(key, value, expiresAt);

    return true;
  }

  async increment(key: string, by: number): Promise<number> {
    const kept = await this.get(key);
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

