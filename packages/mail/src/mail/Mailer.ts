import type { Address, AddressLike, MailTransport } from "#mail";
import type Mailable from "#mail/Mailable";
import PendingMail from "#mail/PendingMail";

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
    const rendered = await mailable.render(this.appName);
    const { to, cc, bcc } = mailable.addressees();

    if(!to.length)
      throw new Error(`${mailable.constructor.name} is to no one: send it with Mail.to(…).`);

    await this.transport.send({
      from: rendered.from ?? this.from,
      replyTo: rendered.replyTo,
      to,
      cc,
      bcc,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      mailable,
    });
  }
}
