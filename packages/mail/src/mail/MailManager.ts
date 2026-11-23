import type { MailConfig } from "#mail";
import ArrayTransport from "#mail/ArrayTransport";
import LogTransport from "#mail/LogTransport";
import Mailer from "#mail/Mailer";

// An app's mailers (H21), as Laravel's MailManager: each made when it's first asked for, from the configuration.
export default class MailManager {
  readonly config: MailConfig;
  protected readonly appName: string;
  private readonly mailers = new Map<string, Mailer>();

  constructor(config: MailConfig, appName = "Hex") {
    this.config = config;
    this.appName = appName;
  }

  mailer(name: string = this.config.default): Mailer {
    const made = this.mailers.get(name);

    if(made)
      return made;

    const settings = this.config.mailers[name];

    if(!settings)
      throw new Error(`There's no mailer named ${name}: the configuration has ${Object.keys(this.config.mailers).join(", ")}.`);

    const mailer = new Mailer(name, settings.transport == "array" ? new ArrayTransport() : new LogTransport(), this.config.from, this.appName);

    this.mailers.set(name, mailer);

    return mailer;
  }
}
