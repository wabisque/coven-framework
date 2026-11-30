// What TypeScript makes of mail (H21): a Mailable's builders are its own, so only build() says what it is;
// Mail.to() takes addresses, Addresses or users; MailFake's checks are given the Mailable's class. Checked by
// `tsc -p packages/mail/tests`, never run.
import { Mail, Mailable, MailMessage } from "@coven-js/mail";

class WelcomeMail extends Mailable {
  readonly name: string;

  constructor(name: string) {
    super();
    this.name = name;
  }

  build() {
    this.subject("Welcome").greeting(`Hello ${this.name}`).line("Welcome to Ledger.");
  }
}

export async function mail() {
  await Mail.to("ama@mensah.test", { email: "kofi@mensah.test", name: "Kofi" }, { address: "esi@mensah.test", name: null }).send(new WelcomeMail("Ama"));
  // @ts-expect-error: a recipient is an address, an Address, or something with an email.
  await Mail.to(42).send(new WelcomeMail("Ama"));
  // @ts-expect-error: the builders are the Mailable's own, for build().
  new WelcomeMail("Ama").subject("Changed");

  const fake = Mail.fake();
  fake.assertSent(WelcomeMail, (mail) => mail.name == "Ama");
  // @ts-expect-error: the check is given a WelcomeMail, which has no url.
  fake.assertSent(WelcomeMail, (mail) => mail.url == "");
}

export function attachments() {
  const message = new MailMessage().subject("Invoice").attachData(new Uint8Array([1]), "INV-0010.pdf").attachData("a,b", "s.csv", { mime: "text/csv" }).attach("/tmp/a.pdf", { as: "b.pdf" });
  // @ts-expect-error: a file's name is text.
  message.attachData("a", 42);
  // @ts-expect-error: the options are as and mime.
  message.attach("/tmp/a.pdf", { name: "b.pdf" });
  // @ts-expect-error: a Mailable's attach() is its own, for build().
  new WelcomeMail("Ama").attach("/tmp/a.pdf");
}
