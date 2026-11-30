// Mail (H21): a Mailable's lines laid out as text and HTML, everything given escaped, or bodies of its own; sent
// through the Mail facade to users and addresses, kept by the array transport or written out by the log one;
// Mail.fake() and its assertions; what's refused — no subject, no one to send to, a line break in a header —
// and the configuration.
import { AssertionError } from "node:assert";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { LogTransport, Mail, Mailable, MailManager, MailMessage, MailServiceProvider } = await import("@coven-js/mail");
const { mailConfigOf } = await import("@coven-js/mail/internal/mail");

class ResetPasswordMail extends Mailable {
  constructor(url) {
    super();
    this.url = url;
  }

  build() {
    this.subject("Reset your password")
      .greeting("Hello Ama,")
      .line("You asked to reset your password <for Ledger>.")
      .action("Reset password", this.url)
      .line("The link lasts 60 minutes.\nIf you didn't ask, you needn't do anything.");
  }
}

class ReceiptMail extends Mailable {
  build() {
    this.subject("Your receipt").text("Paid: GHS 12.00\n").html("<p>Paid: <b>GHS 12.00</b></p>").from({ address: "billing@ledger.test", name: "Ledger Billing" }).replyTo("help@ledger.test");
  }
}

class Untitled extends Mailable {
  build() {
    this.line("Nothing to say.");
  }
}

const app = new Application({ providers: [MailServiceProvider], config: { app: { name: "Ledger" }, mail: { default: "array", mailers: { array: { transport: "array" }, log: { transport: "log" } }, from: { address: "hello@ledger.test", name: "Ledger" } } } });
const ama = { email: "ama@mensah.test", name: "Ama Mensah" };

const rendered = await new ResetPasswordMail("https://ledger.test/reset-password?token=ab&email=ama%40mensah.test").render("Ledger");
check("a Mailable's lines as text: greeting, lines, the button as its text and URL, the lines after, the salutation", rendered.text == "Hello Ama,\n\nYou asked to reset your password <for Ledger>.\n\nReset password: https://ledger.test/reset-password?token=ab&email=ama%40mensah.test\n\nThe link lasts 60 minutes.\nIf you didn't ask, you needn't do anything.\n\nRegards,\nLedger\n", rendered.text);
check("…as HTML: the app's name, a button to the URL, the URL written out, everything escaped, line breaks kept", rendered.html.startsWith("<!DOCTYPE html>") && rendered.html.includes(">Ledger</p>") && rendered.html.includes('<a href="https://ledger.test/reset-password?token=ab&amp;email=ama%40mensah.test" style="display:inline-block') && rendered.html.includes("&lt;for Ledger&gt;") && !rendered.html.includes("<for Ledger>") && rendered.html.includes("60 minutes.<br>If you didn&#39;t ask") && rendered.html.includes("copy this address into your browser"), rendered.html);

await Mail.to(ama).send(new ResetPasswordMail("https://ledger.test/r"));
await Mail.to("kofi@mensah.test").cc({ address: "esi@mensah.test", name: null }).send(new ReceiptMail());
const messages = app.make(MailManager).mailer().transport.messages;
const [reset, receipt] = messages;
check("Mail.to(user).send(): to the user's email and name, from the configuration's address", reset.to[0].address == "ama@mensah.test" && reset.to[0].name == "Ama Mensah" && reset.from.address == "hello@ledger.test" && reset.subject == "Reset your password" && reset.mailable instanceof ResetPasswordMail, JSON.stringify(reset.to));
check("…a Mailable's own text, HTML, from and reply-to; cc", receipt.text == "Paid: GHS 12.00\n" && receipt.html == "<p>Paid: <b>GHS 12.00</b></p>" && receipt.from.name == "Ledger Billing" && receipt.replyTo.address == "help@ledger.test" && receipt.cc[0].address == "esi@mensah.test");

let logged = "";
const log = new LogTransport(text => logged += text);
await log.send(reset);
check("the log transport: the headers and the text, written out", logged.startsWith("---- Mail (ResetPasswordMail) ----\nFrom: Ledger <hello@ledger.test>\nTo: Ama Mensah <ama@mensah.test>\nSubject: Reset your password\n\nHello Ama,") && logged.endsWith("---- End of mail ----\n"), logged);

const refused = async run => {
  try {
    await run();
    return null;
  } catch(error) {
    return error.message;
  }
};
check("no subject: an error", await refused(() => Mail.to(ama).send(new Untitled())) == "Untitled has no subject: give it one in build(), with this.subject().");
check("…no one to send it to", await refused(() => Mail.send(new ReceiptMail())) == "ReceiptMail is to no one: send it with Mail.to(…).");
check("…an address that isn't one, or a name with a line break, which would write headers of its own", await refused(() => Mail.to("ama").send(new ReceiptMail())) == `"ama" isn't an email address.` && await refused(() => Mail.to({ email: "ama@mensah.test", name: "Ama\r\nBcc: everyone@ledger.test" }).send(new ReceiptMail())) == "The name of ama@mensah.test can't have a line break in it.");

const fake = Mail.fake();
check("Mail.fake(): nothing sent yet", !throwsAssertion(() => fake.assertNothingSent()));
await Mail.to(ama).send(new ResetPasswordMail("https://ledger.test/r?token=1"));
await Mail.mailer("log").to(ama).send(new ResetPasswordMail("https://ledger.test/r?token=2"));
check("…what's sent kept, by every mailer, nothing written out", fake.messages.length == 2 && fake.sent(ResetPasswordMail).map(mail => mail.url).join() == "https://ledger.test/r?token=1,https://ledger.test/r?token=2");
check("…assertSent(), with a check of the Mailable and its message", !throwsAssertion(() => fake.assertSent(ResetPasswordMail, (mail, message) => mail.url.endsWith("token=2") && message.to[0].address == "ama@mensah.test").assertSentTimes(ResetPasswordMail, 2).assertNotSent(ReceiptMail)));
check("…each failing, as node:assert's AssertionError, when it doesn't hold", throwsAssertion(() => fake.assertSent(ReceiptMail)) && throwsAssertion(() => fake.assertNothingSent()) && throwsAssertion(() => fake.assertSentTimes(ResetPasswordMail, 1)) && throwsAssertion(() => fake.assertNotSent(ResetPasswordMail, mail => mail.url.endsWith("1"))));

const inline = new MailMessage().subject("Ivy accepted").greeting("Hello Ama,").line("Ivy joined <Mensah>.").action("See members", "https://ledger.test/members").line("That's all.");
const first = await inline.render("Ledger");
const again = await inline.render("Ledger");
check("a MailMessage is a Mailable written inline: its builders public, rendered as any is, and again each time", first.subject == "Ivy accepted" && first.text == "Hello Ama,\n\nIvy joined <Mensah>.\n\nSee members: https://ledger.test/members\n\nThat's all.\n\nRegards,\nLedger\n" && first.html.includes("Ivy joined &lt;Mensah&gt;.") && again.text == first.text && again.subject == first.subject);
await Mail.to(ama).send(new MailMessage().subject("Sent inline").line("Hello"));
check("…sent through Mail like any", app.make(MailManager).mailer().transport.messages.at(-1).subject == "Sent inline" && app.make(MailManager).mailer().transport.messages.at(-1).name == "MailMessage");

const configRefusal = value => {
  try {
    mailConfigOf(value);
    return null;
  } catch(error) {
    return error.message;
  }
};
check("the configuration: a log mailer and an array one, with none", JSON.stringify(mailConfigOf(undefined)) == '{"default":"log","mailers":{"log":{"transport":"log"},"array":{"transport":"array"}},"from":{"address":"hello@example.com","name":"Coven"}}');
check("…what it can't be: said", configRefusal({ mailers: { ses: { transport: "ses" } } }) == `The mail configuration's mailers.ses.transport must be "log", "array" or "smtp".` && configRefusal({ default: "ses" }) == "The mail configuration's default must name one of its mailers (log, array).");

function throwsAssertion(run) {
  try {
    run();
    return false;
  } catch(error) {
    return error instanceof AssertionError;
  }
}
