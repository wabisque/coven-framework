import { Config } from "@hex-js/config";
import type { AddressLike } from "#mail";
import type Mailable from "#mail/Mailable";
import type Mailer from "#mail/Mailer";
import MailFake from "#mail/MailFake";
import MailManager from "#mail/MailManager";
import type PendingMail from "#mail/PendingMail";
import { mailApplication } from "#internal/mail";

// The Mail facade (H21), as Laravel's: the default mailer of the app that last registered MailServiceProvider —
// `await Mail.to(user).send(new ResetPasswordMail(url))` — `Mail.mailer("array")` for another, and
// `Mail.fake()`, for a test.
export default class Mail {
  static mailer(name?: string): Mailer {
    return mailApplication().make(MailManager).mailer(name);
  }

  static to(...addresses: readonly AddressLike[]): PendingMail {
    return Mail.mailer().to(...addresses);
  }

  static cc(...addresses: readonly AddressLike[]): PendingMail {
    return Mail.mailer().cc(...addresses);
  }

  static bcc(...addresses: readonly AddressLike[]): PendingMail {
    return Mail.mailer().bcc(...addresses);
  }

  static send(mailable: Mailable): Promise<void> {
    return Mail.mailer().send(mailable);
  }

  // Keeps what the app sends from now on instead of sending it, and gives what keeps it, to assert on.
  static fake(): MailFake {
    const app = mailApplication();
    const manager = app.make(MailManager);
    const fake = new MailFake(manager.config, appNameOf(app.make(Config)));

    app.instance(MailManager, fake);

    return fake;
  }
}

function appNameOf(config: Config) {
  const name = config.get("app.name");

  return typeof name == "string" && name ? name : "Hex";
}
