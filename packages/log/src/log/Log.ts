import { Config } from "@coven-js/config";
import type { LogLevel, LogMessage } from "#log";
import LogFake from "#log/LogFake";
import type Logger from "#log/Logger";
import LogManager from "#log/LogManager";
import { installUncaughtHandlers, logApplication } from "#internal/log";

// The Log facade (H27), as Laravel's: the default channel of the app that last registered LogServiceProvider —
// `Log.error("The mail wasn't sent", { user: 7, exception: error })` — `Log.channel("daily")` for another,
// `Log.stack(["daily", "stderr"])` for several, and `Log.fake()`, for a test.
export default class Log {
  static channel(name?: string): Logger {
    return logApplication().make(LogManager).channel(name);
  }

  static stack(names: readonly string[]): Logger {
    return logApplication().make(LogManager).stack(names);
  }

  static emergency(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().emergency(message, context);
  }

  static alert(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().alert(message, context);
  }

  static critical(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().critical(message, context);
  }

  static error(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().error(message, context);
  }

  static warning(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().warning(message, context);
  }

  static notice(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().notice(message, context);
  }

  static info(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().info(message, context);
  }

  static debug(message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().debug(message, context);
  }

  static log(level: LogLevel, message: LogMessage, context?: Readonly<Record<string, unknown>>): void {
    Log.channel().log(level, message, context);
  }

  // Has what nothing caught — an unhandled promise rejection, an uncaught exception — written to the log as `critical`, with its
  // stack, and then the process end with code 1, so a supervisor starts it again clean (H29): after one the process may be in a
  // state no one meant, and Node ends it anyway unless something's listening. Called where the process starts (server.ts, coven.ts), once;
  // it gives back a way to take the handlers off. `exit` is what ends the process, for a test to say otherwise.
  static handleUncaught(options: { exit?: (code: number) => void } = {}): () => void {
    return installUncaughtHandlers((error, type) => {
      const message = error instanceof Error ? error : `${type == "unhandledRejection" ? "Unhandled promise rejection" : "Uncaught exception"}: ${String(error)}`;

      Log.channel().critical(message, { type });
    }, options.exit ?? ((code) => process.exit(code)));
  }

  // Keeps what the app logs from now on instead of writing it, and gives what keeps it, to assert on.
  static fake(): LogFake {
    const app = logApplication();
    const manager = app.make(LogManager);
    const environment = app.make(Config).get("app.env");
    const fake = new LogFake(manager.config, { environment: typeof environment == "string" && environment ? environment : "production", basePath: app.basePath });

    app.instance(LogManager, fake);

    return fake;
  }
}
