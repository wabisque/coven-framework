import type { MailConfig, MailTransport, MailerConfig } from "#mail";
import ArrayTransport from "#mail/ArrayTransport";
import LogTransport from "#mail/LogTransport";
import Mailer from "#mail/Mailer";
import SmtpTransport from "#mail/SmtpTransport";

// An app's mailers (H21), as Laravel's MailManager: each made when it's first asked for, from the configuration.
export default class MailManager {
  readonly config: MailConfig;
  protected readonly appName: string;
  private readonly mailers = new Map<string, Mailer>();

  constructor(config: MailConfig, appName = "Coven") {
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

    const mailer = new Mailer(name, this.transportOf(settings), this.config.from, this.appName);

    this.mailers.set(name, mailer);

    return mailer;
  }

  protected transportOf(settings: MailerConfig): MailTransport {
    switch(settings.transport) {
      case "array":
        return new ArrayTransport();
      case "smtp":
        return new SmtpTransport(settings);
      case "log":
        return new LogTransport();
    }
  }
}
