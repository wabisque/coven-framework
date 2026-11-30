// The SMTP transport (H21): what goes over the wire to a mail server — its greeting, STARTTLS and TLS, signing in, who
// it's from and to, the message's headers and its two bodies — and what's refused, said by the server's own words;
// the "smtp" mailer's configuration. Sent to a server of the tests' own (`support/server.mjs`).
import { check } from "@coven-js/suite/check";

import { mailServer } from "./support/server.mjs";

const { Application } = await import("@coven-js/foundation");
const { Mailable, MailManager, MailServiceProvider, SmtpError } = await import("@coven-js/mail");
const { mailConfigOf } = await import("@coven-js/mail/internal/mail");
const { dataOf, encodeWords, header, mailbox } = await import("@coven-js/mail/internal/smtp");

class ResetPasswordMail extends Mailable {
  build() {
    this.subject("Reset your password").greeting("Hello Ama,").line("You asked to reset your password.").action("Reset password", "https://ledger.test/reset-password?token=ab&email=ama%40mensah.test");
  }
}

class Accounts extends Mailable {
  build() {
    this.subject("Your invoice · Façade Ltd — due Friday").text("Total: GH₵ 1,200.00\n.\nA line that is only a dot above.\n").html("<p>Total: <b>GH₵ 1,200.00</b></p>");
  }
}

const ama = { email: "ama@mensah.test", name: "Ama Mensah" };

// A mailer to a server, as a configuration says.
const mailerFor = (server, settings = {}) => new MailManager(mailConfigOf({
  default: "smtp",
  mailers: { smtp: { transport: "smtp", host: "127.0.0.1", port: server.port, encryption: "none", verifyPeer: false, ...settings } },
  from: { address: "hello@ledger.test", name: "Ledger" },
}), "Ledger").mailer();

// A message as it was received: its headers (unfolded), and its parts' bodies decoded.
const parsed = body => {
  const [head = "", ...rest] = body.split("\r\n\r\n");
  const headers = Object.fromEntries(head.replace(/\r\n[ \t]/g, " ").split("\r\n").map(line => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 2)]));
  const boundary = /boundary="([^"]+)"/.exec(headers["Content-Type"] ?? "")?.[1] ?? "";
  const parts = rest.join("\r\n\r\n").split(`--${boundary}`).slice(1, -1).map(part => {
    const [partHead = "", ...text] = part.trim().split("\r\n\r\n");

    return { type: /Content-Type: ([^;]+)/.exec(partHead)?.[1], text: Buffer.from(text.join("").replace(/\r\n/g, ""), "base64").toString() };
  });

  return { head, headers, parts };
};
const words = text => text.replace(/(\?=)\s+(=\?UTF-8)/g, "$1$2").replace(/=\?UTF-8\?B\?([^?]*)\?=/g, (_, encoded) => Buffer.from(encoded, "base64").toString());
const failure = async run => {
  try {
    await run();

    return null;
  } catch(error) {
    return error;
  }
};

// Sending, with nothing hidden: the commands in their order, the envelope, the headers, both bodies.
{
  const server = await mailServer();
  const mailer = mailerFor(server);

  await mailer.to(ama).cc("esi@mensah.test").bcc({ address: "audit@ledger.test", name: null }).send(new ResetPasswordMail());

  const [session] = server.received.sessions;
  const [message] = server.received.messages;
  const mail = parsed(message.body);
  const rendered = await new ResetPasswordMail().render("Ledger");

  check("SMTP: greeted, then who it's from, each who it's to (the bcc too), the message, goodbye", session.commands.map(command => command.split(" ")[0]).join() == "EHLO,MAIL,RCPT,RCPT,RCPT,DATA,QUIT" && session.commands[1] == "MAIL FROM:<hello@ledger.test>" && message.to.join() == "ama@mensah.test,esi@mensah.test,audit@ledger.test", session.commands.join(" | "));
  check("…headers: from, to and cc by name, the subject, the date, an ID of its own, MIME 1.0 — and no Bcc, which would tell the others", mail.headers.From == "Ledger <hello@ledger.test>" && mail.headers.To == "Ama Mensah <ama@mensah.test>" && mail.headers.Cc == "esi@mensah.test" && mail.headers.Subject == "Reset your password" && /^[A-Z][a-z]{2}, \d{1,2} [A-Z][a-z]{2} \d{4} \d\d:\d\d:\d\d \+0000$/.test(mail.headers.Date) && /^<[0-9a-f]{32}@ledger\.test>$/.test(mail.headers["Message-ID"]) && mail.headers["MIME-Version"] == "1.0" && !/^Bcc:/mi.test(mail.head) && !mail.head.includes("audit@ledger.test"), mail.head);
  check("…its text and its HTML, the same as Mailable.render() gives, as the two sides of multipart/alternative", mail.parts.length == 2 && mail.parts[0].type == "text/plain" && mail.parts[0].text == rendered.text && mail.parts[1].type == "text/html" && mail.parts[1].text == rendered.html && mail.headers["Content-Type"].startsWith("multipart/alternative"), JSON.stringify(mail.parts.map(part => part.type)));

  await server.close();
}

// Another language, and a line of only a dot.
{
  const server = await mailServer();

  await mailerFor(server).to({ email: "kofi@mensah.test", name: "Boateng, Kofi «Éfúa» 吴" }).send(new Accounts());

  const mail = parsed(server.received.messages[0].body);

  check("a subject that isn't ASCII is encoded words, which read back as written; a name too, quoted if it holds a comma", words(mail.headers.Subject) == "Your invoice · Façade Ltd — due Friday" && /^=\?UTF-8\?B\?/.test(mail.headers.Subject) && words(mail.headers.To) == "Boateng, Kofi «Éfúa» 吴 <kofi@mensah.test>", mail.head);
  check("…its bodies in base64, so any text and any line (here one that's only a dot) arrives as written", mail.parts[0].text == "Total: GH₵ 1,200.00\n.\nA line that is only a dot above.\n" && mail.parts[1].text == "<p>Total: <b>GH₵ 1,200.00</b></p>");
  check("…encoded words are short enough for a line, cut between characters", encodeWords("é".repeat(100)).split(" ").every(word => word.length <= 75 && /^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/.test(word)) && words(encodeWords("é".repeat(100))) == "é".repeat(100) && words(encodeWords("吴".repeat(40))) == "吴".repeat(40));
  check("…a name with a meaning in an address is quoted, its quotes escaped", mailbox({ address: "a@b.test", name: `Mensah, "Ama"` }) == `"Mensah, \\"Ama\\"" <a@b.test>` && mailbox({ address: "a@b.test", name: "Ama Mensah" }) == "Ama Mensah <a@b.test>");
  const long = Array.from({ length: 12 }, (_, index) => `Person Number${index} <person${index}@example.test>`).join(", ");
  const folded = header("To", long).split("\r\n");

  check("…headers are folded at spaces, on lines of 78 or fewer, each after the first indented, and read back whole", folded.length > 1 && folded.every(line => line.length <= 78) && folded.slice(1).every(line => line.startsWith(" ")) && folded.join("").replace(/ +/g, " ") == `To: ${long}`.replace(/ +/g, " "), folded.join("|"));
  check("…a line that starts with a dot gets another before it, and the data ends with a line of only a dot", dataOf("a\r\n.b\r\n..c\r\n") == "a\r\n..b\r\n...c\r\n.\r\n" && dataOf(".first\nlast") == "..first\r\nlast\r\n.\r\n");

  await server.close();
}

// Private: TLS from the first byte, or moved into it.
{
  const direct = await mailServer({ tls: true });

  await mailerFor(direct, { encryption: "tls" }).to(ama).send(new ResetPasswordMail());
  check("encryption tls: the connection in TLS from the start", direct.received.messages[0]?.secure === true && direct.received.sessions[0].commands[0].startsWith("EHLO"));
  await direct.close();

  const upgraded = await mailServer({ starttls: true });

  await mailerFor(upgraded, { encryption: "starttls" }).to(ama).send(new ResetPasswordMail());
  check("encryption starttls: greeted twice, moved into TLS between, the message sent over it", upgraded.received.messages[0]?.secure === true && upgraded.received.sessions[0].commands.slice(0, 3).map(command => command.split(" ")[0]).join() == "EHLO,STARTTLS,EHLO", upgraded.received.sessions[0].commands.join(" | "));
  await upgraded.close();

  const plain = await mailServer();
  const without = await failure(() => mailerFor(plain, { encryption: "starttls" }).to(ama).send(new ResetPasswordMail()));

  check("…a server that doesn't offer it is refused, not sent to in the clear", without instanceof SmtpError && without.message.includes("doesn't offer STARTTLS") && plain.received.messages.length == 0, without?.message);
  await plain.close();

  const clear = await mailServer();
  const mixedUp = await failure(() => mailerFor(clear, { encryption: "tls" }).to(ama).send(new ResetPasswordMail()));

  check("…TLS from the first byte to a port that starts in the clear (587, 2525) says what to set instead", mixedUp instanceof SmtpError && mixedUp.message.includes(`set the mailer's encryption to "starttls"`) && clear.received.messages.length == 0, mixedUp?.message);
  await clear.close();

  const untrusted = await mailServer({ tls: true });
  const refused = await failure(() => mailerFor(untrusted, { encryption: "tls", verifyPeer: true }).to(ama).send(new ResetPasswordMail()));

  check("…a certificate that isn't trusted is refused (verifyPeer, on unless it's turned off)", refused instanceof SmtpError && /certificate|connect/i.test(refused.message) && untrusted.received.messages.length == 0, refused?.message);
  await untrusted.close();
}

// Signing in.
{
  const login = { username: "ledger", password: "s3cret:Ünï" };
  const plain = await mailServer({ auth: ["LOGIN", "PLAIN"], plain: true, login });

  await mailerFor(plain, { username: login.username, password: login.password }).to(ama).send(new ResetPasswordMail());
  check("AUTH PLAIN, when the server offers it: the user shown as signed in", plain.received.messages[0]?.user == "ledger" && plain.received.sessions[0].commands.some(command => command.startsWith("AUTH PLAIN ")));
  await plain.close();

  const only = await mailServer({ auth: ["LOGIN"], plain: true, login });

  await mailerFor(only, { username: login.username, password: login.password }).to(ama).send(new ResetPasswordMail());
  check("…AUTH LOGIN, when it's all it offers", only.received.messages[0]?.user == "ledger" && only.received.sessions[0].commands.some(command => command == "AUTH LOGIN"));
  await only.close();

  const wrong = await mailServer({ auth: ["PLAIN"], plain: true, login });
  const error = await failure(() => mailerFor(wrong, { username: "ledger", password: "nope" }).to(ama).send(new ResetPasswordMail()));

  check("…a wrong password: an SmtpError with the server's code and words, not retried", error instanceof SmtpError && error.code == 535 && error.temporary === false && error.message.includes("Authentication credentials invalid") && wrong.received.messages.length == 0, error?.message);
  await wrong.close();

  const none = await mailServer({ auth: ["CRAM-MD5"], plain: true, login });
  const unknown = await failure(() => mailerFor(none, { username: "ledger", password: "x" }).to(ama).send(new ResetPasswordMail()));

  check("…a server that offers no way Coven knows is said so", unknown instanceof SmtpError && unknown.message.includes("PLAIN or LOGIN") && unknown.message.includes("CRAM-MD5"), unknown?.message);
  await none.close();
}

// Refused, or not answered.
{
  const picky = await mailServer({ refuse: "gone@mensah.test" });
  const error = await failure(() => mailerFor(picky).to(ama, "gone@mensah.test").send(new ResetPasswordMail()));

  check("a recipient the server refuses: an error with its code and words, and nothing sent", error instanceof SmtpError && error.code == 550 && error.message == "The server answered 550 5.1.1 No such user to RCPT" && error.temporary === false && picky.received.messages.length == 0, error?.message);
  await picky.close();

  const busy = await mailServer({ greeting: "421 mail.test Too busy, try later" });
  const later = await failure(() => mailerFor(busy).to(ama).send(new ResetPasswordMail()));

  check("…a 4xx is temporary, to try again; the greeting's too", later instanceof SmtpError && later.code == 421 && later.temporary === true, later?.message);
  await busy.close();

  const silent = await mailServer({ silent: true });
  const waited = await failure(() => mailerFor(silent, { timeout: 0.3 }).to(ama).send(new ResetPasswordMail()));

  check("a server that doesn't answer: an error once the timeout's passed, no code", waited instanceof SmtpError && waited.code === null && waited.temporary === true && /didn't answer in 0\.3 seconds/.test(waited.message), waited?.message);
  await silent.close();

  const closed = await mailServer();
  const { port } = closed;

  await closed.close();

  const refusedConnection = await failure(() => mailerFor({ port }).to(ama).send(new ResetPasswordMail()));

  check("a server that isn't there: said, with its address", refusedConnection instanceof SmtpError && refusedConnection.message.startsWith(`Couldn't connect to 127.0.0.1:${port}`), refusedConnection?.message);

  const unicode = await mailServer();
  const abroad = await failure(() => mailerFor(unicode).to("ama@mensah.test", "kofi@münchen.test").send(new ResetPasswordMail()));

  check("an address that isn't ASCII, which SMTP can't carry without an extension: refused before anything's sent", abroad?.message.includes("has characters SMTP can't carry") && unicode.received.messages.length == 0 && unicode.received.sessions.length == 0, abroad?.message);
  await unicode.close();
}

// Through the app, as Mail does.
{
  const server = await mailServer();
  const app = new Application({ providers: [MailServiceProvider], config: { app: { name: "Ledger" }, mail: { default: "smtp", mailers: { smtp: { transport: "smtp", host: "127.0.0.1", port: String(server.port), encryption: "none" } }, from: { address: "hello@ledger.test", name: "Ledger" } } } });
  const { Mail } = await import("@coven-js/mail");

  await Mail.to(ama).send(new ResetPasswordMail());
  check("Mail.to().send() through an app configured for smtp (a port given as text, as an environment gives it)", server.received.messages.length == 1 && app.make(MailManager).config.mailers.smtp.port == server.port);
  await server.close();
}

// The configuration.
const refusal = value => {
  try {
    mailConfigOf(value);

    return null;
  } catch(error) {
    return error.message;
  }
};
const accepted = settings => refusal({ default: "smtp", mailers: { smtp: { transport: "smtp", ...settings } } });
const smtp = settings => mailConfigOf({ mailers: { smtp: { transport: "smtp", ...settings } }, default: "smtp" }).mailers.smtp;

check("smtp's settings: defaults — port 587 and starttls, no one signing in, 30 seconds, the certificate checked", JSON.stringify(smtp({ host: "smtp.example.test" })) == '{"transport":"smtp","host":"smtp.example.test","port":587,"encryption":"starttls","username":null,"password":null,"timeout":30000,"localDomain":null,"verifyPeer":true}', JSON.stringify(smtp({ host: "smtp.example.test" })));
check("…its encryption from the port, unless it says: 465 tls, 587 starttls, any other none — but starttls when there's a password to send, as Mailtrap's 2525", smtp({ host: "h.test", port: 465 }).encryption == "tls" && smtp({ host: "h.test", port: "587" }).encryption == "starttls" && smtp({ host: "h.test", port: 2525 }).encryption == "none" && smtp({ host: "h.test", port: 2525, username: "u", password: "p" }).encryption == "starttls" && smtp({ host: "h.test", port: 2525, username: "u", password: "p", encryption: "tls" }).encryption == "tls" && smtp({ host: "h.test", port: 2525, encryption: "starttls" }).encryption == "starttls");
check("…an empty username (an environment's) is no one signing in; its password with it", smtp({ host: "h.test", username: "", password: "x" }).username === null && smtp({ host: "h.test", username: "", password: "x" }).password === null && smtp({ host: "h.test", username: "u" }).password === "");
check("…what's missing or wrong, said", refusal({ mailers: { smtp: { transport: "smtp" } } }) == "The mail configuration's mailers.smtp.host is needed: the mail server's, as smtp.example.com." && refusal({ mailers: { smtp: { transport: "smtp", host: "h", port: 70000 } } }) == "The mail configuration's mailers.smtp.port must be a port, 1 to 65535." && refusal({ mailers: { smtp: { transport: "smtp", host: "h", encryption: "ssl" } } }) == `The mail configuration's mailers.smtp.encryption must be "tls", "starttls" or "none".` && refusal({ mailers: { smtp: { transport: "smtp", host: "h", timeout: 0 } } }) == "The mail configuration's mailers.smtp.timeout must be the seconds to wait on the server, more than 0." && refusal({ mailers: { x: { transport: "sendmail" } } }) == `The mail configuration's mailers.x.transport must be "log", "array" or "smtp".`);
check("…a password isn't sent in the clear to a server that isn't this computer's", refusal({ mailers: { smtp: { transport: "smtp", host: "smtp.example.test", port: 2525, encryption: "none", username: "u", password: "p" } } }) == `The mail configuration's mailers.smtp would send its password to smtp.example.test with no encryption: set encryption to "starttls" or "tls".` && accepted({ host: "127.0.0.1", port: 2525, encryption: "none", username: "u", password: "p" }) === null && accepted({ host: "localhost", port: 2525, encryption: "none", username: "u" }) === null && accepted({ host: "smtp.example.test", port: 2525, encryption: "starttls", username: "u" }) === null);
