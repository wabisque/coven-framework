import type { LogHandler, LogRecord } from "#log";
import { formatRecord } from "#internal/log";

// Writes what's logged to the console's error stream (the "stderr" driver, H27), in lines, unless it's given somewhere
// else to write.
export default class StderrHandler implements LogHandler {
  private readonly write: (text: string) => void;

  constructor(write: (text: string) => void = (text) => process.stderr.write(text)) {
    this.write = write;
  }

  handle(record: LogRecord): void {
    this.write(formatRecord(record));
  }
}
