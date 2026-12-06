import { Job } from "@coven-js/queue";
import type { QueuedMessage } from "#mail";
import MailManager from "#mail/MailManager";
import { mailApplication } from "#internal/mail";

// The job a queued mail is (H28), as Laravel's SendQueuedMailable: it carries the message the Mailable built when it was queued,
// and sends it by the mailer it was queued for. Tried three times, after 10 seconds and then 60, so a mail server that's down
// for a minute loses nothing; a job found by the worker through MailServiceProvider, not app/Jobs.
export default class SendQueuedMessage extends Job {
  override tries = 3;
  override backoff = [10, 60];
  override timeout = 120;
  readonly mailer: string;
  readonly message: QueuedMessage;

  constructor(mailer: string, message: QueuedMessage) {
    super();

    this.mailer = mailer;
    this.message = message;
  }

  async handle() {
    await mailApplication().make(MailManager).mailer(this.mailer).transport.send({ ...this.message, mailable: null });
  }
}
