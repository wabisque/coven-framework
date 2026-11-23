import type { AddressLike } from "#mail";
import type Mailable from "#mail/Mailable";
import type Mailer from "#mail/Mailer";

// Who a mail's to, as Mail.to() starts it (H21): then send() gives the Mailable them, and sends it.
export default class PendingMail {
  private readonly mailer: Mailer;
  private readonly recipients: { to: AddressLike[]; cc: AddressLike[]; bcc: AddressLike[] } = { to: [], cc: [], bcc: [] };

  constructor(mailer: Mailer) {
    this.mailer = mailer;
  }

  to(...addresses: readonly AddressLike[]): this {
    this.recipients.to.push(...addresses);

    return this;
  }

  cc(...addresses: readonly AddressLike[]): this {
    this.recipients.cc.push(...addresses);

    return this;
  }

  bcc(...addresses: readonly AddressLike[]): this {
    this.recipients.bcc.push(...addresses);

    return this;
  }

  send(mailable: Mailable): Promise<void> {
    return this.mailer.send(mailable.to(...this.recipients.to).cc(...this.recipients.cc).bcc(...this.recipients.bcc));
  }
}
