import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import type { LogRecord } from "#log";
import FileHandler from "#log/FileHandler";
import { dailyPath, dailyPattern } from "#internal/log";

// Appends what's logged to a file for each day (the "daily" driver, H27), `coven-2026-11-29.log` for `coven.log` (UTC),
// and, when a day's first is written, removes the files of days more than `days` before it, as Laravel's does.
export default class DailyFileHandler extends FileHandler {
  private readonly days: number;
  private pruned = "";

  constructor(path: string, days: number) {
    super(path);

    this.days = days;
  }

  protected override fileFor(record: LogRecord): string {
    const day = record.time.toISOString().slice(0, 10);

    if(day != this.pruned) {
      this.pruned = day;
      this.prune(record.time);
    }

    return dailyPath(this.path, record.time);
  }

  // Removes the days' files older than the days kept; one that can't be isn't worth stopping a log for.
  private prune(now: Date): void {
    const folder = dirname(this.path);
    const pattern = dailyPattern(this.path);
    const oldest = new Date(now.getTime() - (this.days - 1) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    try {
      mkdirSync(folder, { recursive: true });

      for(const name of readdirSync(folder))
        if(pattern.test(name) && (/\d{4}-\d{2}-\d{2}/.exec(name)?.[0] ?? "9") < oldest)
          rmSync(join(folder, name), { force: true });
    } catch {
      // Nothing to remove, or no right to.
    }
  }
}
