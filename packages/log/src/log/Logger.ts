import type { LogDestination, LogLevel, LogMessage, LogRecord } from "#log";
import ArrayHandler from "#log/ArrayHandler";
import { atLeast } from "#internal/log";

// A channel (H27), as Laravel's: where records go, each with the least serious level it wants. `logger.error("The mail wasn't
// sent", { user: 7, exception: error })`, or `logger.error(error)`, which is the same with the error's message. A
// destination that fails is written about on the console, not thrown: logging mustn't be what breaks a request.
export default class Logger {
  readonly name: string;
  readonly destinations: readonly LogDestination[];
  private readonly environment: string;

  constructor(name: string, environment: string, destinations: readonly LogDestination[]) {
    this.name = name;
    this.environment = environment;
    this.destinations = destinations;
  }

  // What its array destinations have kept.
  get records(): LogRecord[] {
    return this.destinations.flatMap(({ handler }) => handler instanceof ArrayHandler ? handler.records : []);
  }

  emergency(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    this.log("emergency", message, context);
  }

  alert(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    this.log("alert", message, context);
  }

  critical(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    this.log("critical", message, context);
  }

  error(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    this.log("error", message, context);
  }

  warning(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    this.log("warning", message, context);
  }

  notice(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    this.log("notice", message, context);
  }

  info(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    this.log("info", message, context);
  }

  debug(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    this.log("debug", message, context);
  }

  log(level: LogLevel, message: LogMessage, context: Readonly<Record<string, unknown>> = {}): void {
    const record: LogRecord = message instanceof Error
      ? { time: new Date(), level, channel: this.environment, message: message.message || message.name, context: { ...context, exception: message } }
      : { time: new Date(), level, channel: this.environment, message, context };

    for(const { handler, level: least } of this.destinations) {
      if(!atLeast(level, least))
        continue;

      try {
        handler.handle(record);
      } catch(failure) {
        process.stderr.write(`Logging to ${handler.constructor.name} failed: ${failure instanceof Error ? failure.message : String(failure)}\n`);
      }
    }
  }
}
