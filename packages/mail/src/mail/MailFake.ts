import { AssertionError } from "node:assert";
import type { MailConfig, Message, QueuedMessage } from "#mail";
import ArrayTransport from "#mail/ArrayTransport";
import type Mailable from "#mail/Mailable";
import Mailer from "#mail/Mailer";
import MailManager from "#mail/MailManager";

// What Mail.fake() puts in the app's MailManager's place (H21), as Laravel's MailFake: every mailer keeps what's
// sent instead of sending it, and the assertions say what was — each a node:assert AssertionError when it wasn't.
export default class MailFake extends MailManager {
  readonly transport = new ArrayTransport();

  constructor(config: MailConfig, appName?: string) {
    super(config, appName);
  }

  // What was queued, not sent: the Mailable, the message it made, and the seconds it was told to wait.
  readonly queuedMail: { mailable: Mailable; message: QueuedMessage; delay: number }[] = [];

  override mailer(name: string = this.config.default): Mailer {
    const queuedMail = this.queuedMail;

    return new class extends Mailer {
      protected override async queuer(mailable: Mailable, message: QueuedMessage, delay: number): Promise<void> {
        queuedMail.push({ mailable, message, delay });
      }
    }(name, this.transport, this.config.from, this.appName);
  }

  // What was sent, as messages.
  get messages(): readonly Message[] {
    return this.transport.messages;
  }

  // The Mailables of a class sent, and that the check holds of, if one's given.
  sent<TMailable extends Mailable>(mailable: abstract new (...args: never[]) => TMailable, check: (mail: TMailable, message: Message) => boolean = () => true): TMailable[] {
    return this.transport.messages.flatMap((message) => message.mailable instanceof mailable && check(message.mailable, message) ? [message.mailable] : []);
  }

  assertSent<TMailable extends Mailable>(mailable: abstract new (...args: never[]) => TMailable, check?: (mail: TMailable, message: Message) => boolean): this {
    if(!this.sent(mailable, check).length)
      throw new AssertionError({ message: `Expected ${mailable.name} to be sent${check ? " as checked" : ""}; it wasn't.` });

    return this;
  }

  assertSentTimes<TMailable extends Mailable>(mailable: abstract new (...args: never[]) => TMailable, times: number): this {
    const count = this.sent(mailable).length;

    if(count != times)
      throw new AssertionError({ message: `Expected ${mailable.name} to be sent ${times} times; it was ${count}.` });

    return this;
  }

  assertNotSent<TMailable extends Mailable>(mailable: abstract new (...args: never[]) => TMailable, check?: (mail: TMailable, message: Message) => boolean): this {
    if(this.sent(mailable, check).length)
      throw new AssertionError({ message: `Expected ${mailable.name} not to be sent${check ? " as checked" : ""}; it was.` });

    return this;
  }

  assertNothingSent(): this {
    if(this.transport.messages.length)
      throw new AssertionError({ message: `Expected nothing to be sent; ${this.transport.messages.length} were.` });

    return this;
  }

  // The Mailables of a class queued (H28), and that the check holds of, if one's given.
  queued<TMailable extends Mailable>(mailable: abstract new (...args: never[]) => TMailable, check: (mail: TMailable, message: QueuedMessage) => boolean = () => true): TMailable[] {
    return this.queuedMail.flatMap((each) => each.mailable instanceof mailable && check(each.mailable, each.message) ? [each.mailable] : []);
  }

  assertQueued<TMailable extends Mailable>(mailable: abstract new (...args: never[]) => TMailable, check?: (mail: TMailable, message: QueuedMessage) => boolean): this {
    if(!this.queued(mailable, check).length)
      throw new AssertionError({ message: `Expected ${mailable.name} to be queued${check ? " as checked" : ""}; it wasn't.` });

    return this;
  }

  assertQueuedTimes<TMailable extends Mailable>(mailable: abstract new (...args: never[]) => TMailable, times: number): this {
    const count = this.queued(mailable).length;

    if(count != times)
      throw new AssertionError({ message: `Expected ${mailable.name} to be queued ${times} times; it was ${count}.` });

    return this;
  }

  assertNotQueued<TMailable extends Mailable>(mailable: abstract new (...args: never[]) => TMailable, check?: (mail: TMailable, message: QueuedMessage) => boolean): this {
    if(this.queued(mailable, check).length)
      throw new AssertionError({ message: `Expected ${mailable.name} not to be queued${check ? " as checked" : ""}; it was.` });

    return this;
  }

  assertNothingQueued(): this {
    if(this.queuedMail.length)
      throw new AssertionError({ message: `Expected nothing to be queued; ${this.queuedMail.length} were.` });

    return this;
  }
}
