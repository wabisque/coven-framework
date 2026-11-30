import type { Application } from "@coven-js/foundation";
import CacheManager from "#cache/CacheManager";
import { BEATS } from "#internal/cache";

// A process saying it's alive (H42): the queue worker and the scheduler `beat()` as they go round — at most every 15 seconds, however often they're asked — by a value in the cache that
// every process shares, and the health check reads `age()`: the seconds since the last, or null if there never was one. A worker that's hung or gone is found by its silence, which a
// process that merely exists (a supervisor's "running") doesn't say. Never an error: a cache that can't be written is no reason for a worker to stop.
export default class Heartbeat {
  static readonly PREFIX = "coven:heartbeat:";

  static async beat(app: Application, name: string): Promise<void> {
    const now = Date.now();

    if(now - (BEATS.get(name) ?? 0) < 15_000)
      return;

    BEATS.set(name, now);

    try {
      await app.make(CacheManager).store().put(`${Heartbeat.PREFIX}${name}`, now, 3600);
    } catch {
      // The heartbeat is a courtesy.
    }
  }

  static async age(app: Application, name: string): Promise<number | null> {
    const last = await app.make(CacheManager).store().get(`${Heartbeat.PREFIX}${name}`);

    return typeof last == "number" ? Math.max(0, (Date.now() - last) / 1000) : null;
  }
}
