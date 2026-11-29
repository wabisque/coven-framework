export { default as ArrayHandler } from "#log/ArrayHandler";
export { default as DailyFileHandler } from "#log/DailyFileHandler";
export { default as FileHandler } from "#log/FileHandler";
export { default as Log } from "#log/Log";
export { default as LogFake } from "#log/LogFake";
export { default as LogManager } from "#log/LogManager";
export { default as LogServiceProvider } from "#log/LogServiceProvider";
export { default as Logger } from "#log/Logger";
export { default as StderrHandler } from "#log/StderrHandler";

// How serious a record is, as PSR-3's levels, which Laravel's logging has: `emergency` the most, `debug` the least.
export type LogLevel = "emergency" | "alert" | "critical" | "error" | "warning" | "notice" | "info" | "debug";

// What's logged (H27): when, how serious, the app's environment as the channel (`local`, `production`, as Laravel's
// lines show), the message, and the context given with it — an `exception` in it is an error, written with its stack.
export interface LogRecord {
  readonly time: Date;
  readonly level: LogLevel;
  readonly channel: string;
  readonly message: string;
  readonly context: Readonly<Record<string, unknown>>;
}

// What a record is written by: a file, the console, an array.
export interface LogHandler {
  handle(record: LogRecord): void;
}

// A channel's settings, as `config/logging.ts` gives them, Laravel's config/logging.php's, checked, what's left out filled in:
// `stack` writes to the channels it names; `single` to one file; `daily` to a file for each day, `days` of them kept; `stderr` to
// the console; `array` keeps records, for tests; `null` drops them. `level` is the least serious that's written.
export type ChannelConfig =
  | { driver: "stack"; channels: string[] }
  | { driver: "single"; path: string; level: LogLevel }
  | { driver: "daily"; path: string; days: number; level: LogLevel }
  | { driver: "stderr"; level: LogLevel }
  | { driver: "array"; level: LogLevel }
  | { driver: "null" };

export interface LogConfig {
  default: string;
  channels: Readonly<Record<string, ChannelConfig>>;
}

// A handler with the least serious level it's given.
export interface LogDestination {
  readonly handler: LogHandler;
  readonly level: LogLevel;
}

// A message, or an error (its message, and the error itself as the context's `exception`).
export type LogMessage = string | Error;
