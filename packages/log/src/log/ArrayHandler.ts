import type { LogHandler, LogRecord } from "#log";

// Keeps what's logged (the "array" driver, H27), as Laravel's: for tests, which read `records`.
export default class ArrayHandler implements LogHandler {
  readonly records: LogRecord[] = [];

  handle(record: LogRecord): void {
    this.records.push(record);
  }

  flush(): void {
    this.records.length = 0;
  }
}
