import type { ChannelConfig, LogConfig, LogDestination } from "#log";
import ArrayHandler from "#log/ArrayHandler";
import DailyFileHandler from "#log/DailyFileHandler";
import FileHandler from "#log/FileHandler";
import Logger from "#log/Logger";
import StderrHandler from "#log/StderrHandler";
import { pathIn } from "#internal/log";

// An app's channels (H27), as Laravel's LogManager: each made when it's first asked for, from the configuration — `stack`
// ones from the others', a file's path from the app's base path.
export default class LogManager {
  readonly config: LogConfig;
  protected readonly environment: string;
  protected readonly basePath: string;
  private readonly channels = new Map<string, Logger>();

  constructor(config: LogConfig, options: { environment?: string; basePath?: string } = {}) {
    this.config = config;
    this.environment = options.environment ?? "production";
    this.basePath = options.basePath ?? process.cwd();
  }

  // The channel by that name, or the default one.
  channel(name: string = this.config.default): Logger {
    const made = this.channels.get(name);

    if(made)
      return made;

    const logger = new Logger(name, this.environment, this.destinationsOf(name, []));

    this.channels.set(name, logger);

    return logger;
  }

  // A channel that writes to several, as a `stack` of the configuration does, made on the spot.
  stack(names: readonly string[]): Logger {
    return new Logger(names.join(","), this.environment, names.flatMap((name) => this.destinationsOf(name, [])));
  }

  private destinationsOf(name: string, path: readonly string[]): LogDestination[] {
    const settings: ChannelConfig | undefined = this.config.channels[name];

    if(!settings)
      throw new Error(`There's no log channel named ${name}: the configuration has ${Object.keys(this.config.channels).join(", ")}.`);

    if(path.includes(name))
      throw new Error(`The log channel ${name} is in its own stack: ${[...path, name].join(" → ")}.`);

    switch(settings.driver) {
      case "stack":
        return settings.channels.flatMap((member) => this.destinationsOf(member, [...path, name]));
      case "single":
        return [{ handler: new FileHandler(pathIn(this.basePath, settings.path)), level: settings.level }];
      case "daily":
        return [{ handler: new DailyFileHandler(pathIn(this.basePath, settings.path), settings.days), level: settings.level }];
      case "stderr":
        return [{ handler: new StderrHandler(), level: settings.level }];
      case "array":
        return [{ handler: new ArrayHandler(), level: settings.level }];
      case "null":
        return [];
    }
  }
}
