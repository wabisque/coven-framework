import { Queue } from "@coven-js/queue";
import type { Address, AddressLike, MailTransport, Message, QueuedMessage } from "#mail";
import type Mailable from "#mail/Mailable";
import PendingMail from "#mail/PendingMail";
import SendQueuedMessage from "#mail/SendQueuedMessage";

// A mailer (H21): a transport, who mail is from, and the app's name for the layout. `mailer.to(user).send(mail)`.
export default class Mailer {
  readonly name: string;
  readonly transport: MailTransport;
  private readonly from: Address;
  private readonly appName: string;

  constructor(name: string, transport: MailTransport, from: Address, appName: string) {
    this.name = name;
    this.transport = transport;
    this.from = from;
    this.appName = appName;
  }

  to(...addresses: readonly AddressLike[]): PendingMail {
    return new PendingMail(this).to(...addresses);
  }

  cc(...addresses: readonly AddressLike[]): PendingMail {
    return new PendingMail(this).cc(...addresses);
  }

  bcc(...addresses: readonly AddressLike[]): PendingMail {
    return new PendingMail(this).bcc(...addresses);
  }

  // Sends a Mailable to those it's to; one to no one is an error.
  async send(mailable: Mailable): Promise<void> {
    await this.transport.send(await this.build(mailable));
  }

  // Builds a Mailable now, and queues the finished message to be sent by a worker (H28): its subject, text, HTML and links are
  // as they are now, and what's queued is the message, so the worker needs nothing of the Mailable's class. After `delay` seconds.
  async queue(mailable: Mailable, delay = 0): Promise<void> {
    const { mailable: _built, ...message } = await this.build(mailable);

    await this.queuer(mailable, message, delay);
  }

  protected queuer(_mailable: Mailable, message: QueuedMessage, delay: number): Promise<void> {
    return Queue.push(new SendQueuedMessage(this.name, message).delay(delay));
  }

  // A Mailable as the message it makes.
  private async build(mailable: Mailable): Promise<Message> {
    const rendered = await mailable.render(this.appName);
    const { to, cc, bcc } = mailable.addressees();

    if(!to.length)
      throw new Error(`${mailable.constructor.name} is to no one: send it with Mail.to(…).`);

    return {
      name: mailable.constructor.name,
      from: rendered.from ?? this.from,
      replyTo: rendered.replyTo,
      to,
      cc,
      bcc,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      attachments: rendered.attachments,
      mailable,
    };
  }
}
