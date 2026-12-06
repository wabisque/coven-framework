import { AssertionError } from "node:assert";
import type { LogConfig, LogLevel, LogRecord } from "#log";
import ArrayHandler from "#log/ArrayHandler";
import Logger from "#log/Logger";
import LogManager from "#log/LogManager";

// What Log.fake() puts in the app's LogManager's place (H27), as Laravel's fake: every channel keeps what's logged instead of
// writing it, and the assertions say what was — each a node:assert AssertionError when it wasn't.
export default class LogFake extends LogManager {
  readonly handler = new ArrayHandler();
  private readonly fakeLogger: Logger;

  constructor(config: LogConfig, options: { environment?: string; basePath?: string } = {}) {
    super(config, options);

    this.fakeLogger = new Logger("fake", this.environment, [{ handler: this.handler, level: "debug" }]);
  }

  override channel(): Logger {
    return this.fakeLogger;
  }

  override stack(): Logger {
    return this.fakeLogger;
  }

  // What was logged, of a level if one's given, and as the check says.
  logged(level?: LogLevel, check: (record: LogRecord) => boolean = () => true): LogRecord[] {
    return this.handler.records.filter((record) => (level === undefined || record.level == level) && check(record));
  }

  assertLogged(level: LogLevel, check?: (record: LogRecord) => boolean): this {
    if(!this.logged(level, check).length)
      throw new AssertionError({ message: `Expected a ${level} to be logged${check ? " as checked" : ""}; it wasn't.` });

    return this;
  }

  assertLoggedTimes(level: LogLevel, times: number): this {
    const count = this.logged(level).length;

    if(count != times)
      throw new AssertionError({ message: `Expected ${times} ${level} records to be logged; ${count} were.` });

    return this;
  }

  assertNotLogged(level: LogLevel, check?: (record: LogRecord) => boolean): this {
    if(this.logged(level, check).length)
      throw new AssertionError({ message: `Expected no ${level} to be logged${check ? " as checked" : ""}; one was.` });

    return this;
  }

  assertNothingLogged(): this {
    if(this.handler.records.length)
      throw new AssertionError({ message: `Expected nothing to be logged; ${this.handler.records.length} records were.` });

    return this;
  }
}
