import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { LogHandler, LogRecord } from "#log";
import { formatRecord } from "#internal/log";

// Appends what's logged to one file (the "single" driver, H27), made, with its folder, when it's first written.
// Written as it's logged, synchronously, so a crash right after loses nothing and lines stay in order.
export default class FileHandler implements LogHandler {
  protected readonly path: string;
  private made = false;

  constructor(path: string) {
    this.path = path;
  }

  handle(record: LogRecord): void {
    this.append(this.fileFor(record), formatRecord(record));
  }

  protected fileFor(_record: LogRecord): string {
    return this.path;
  }

  protected append(file: string, text: string): void {
    if(!this.made) {
      mkdirSync(dirname(file), { recursive: true });
      this.made = true;
    }

    try {
      appendFileSync(file, text);
    } catch(error) {
      // Its folder's gone — cleared out, or rotated away by something else — so make it again, once, and write.
      if(!(error instanceof Error && "code" in error && error.code == "ENOENT"))
        throw error;

      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, text);
    }
  }
}
