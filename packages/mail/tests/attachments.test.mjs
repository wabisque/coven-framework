// Files with a mail (H44): attach() and attachData(), the message they make, what an SMTP server receives (a multipart/mixed
// holding the bodies and each file, named in a header as a mail client reads it), a queued mail that carries them in its
// payload, and what's refused.
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check } from "@coven-js/suite/check";

import { mailServer } from "./support/server.mjs";

const { Mailable, MailMessage, MailManager, LogTransport } = await import("@coven-js/mail");
const { mailConfigOf, MOST_ATTACHMENT_BYTES, typeOfName } = await import("@coven-js/mail/internal/mail");

const ama = { email: "ama@mensah.test", name: "Ama Mensah" };
const pdf = Buffer.from("%PDF-1.4\n% a stand-in\nÿ\u0000\u0001 binary \n%%EOF\n", "latin1");
const folder = await mkdtemp(join(tmpdir(), "coven-mail-"));
await writeFile(join(folder, "statement.csv"), "Code,Account\r\n1000,Cash\r\n");

class Invoice extends Mailable {
  build() {
    this.subject("Your invoice INV-0010").line("It's attached.").attachData(pdf, "INV-0010.pdf").attach(join(folder, "statement.csv"));
  }
}

class Odd extends Mailable {
  build() {
    this.subject("Odd name").text("x").attachData("Ɛyɛ papa", "Ɛyɛ \"papa\".txt", { mime: "text/plain" });
  }
}

const failure = async run => { try { await run(); return null; } catch(error) { return error; } };
const mailerFor = (server, config = {}) => new MailManager(mailConfigOf({ default: "smtp", mailers: { smtp: { transport: "smtp", host: "127.0.0.1", port: server.port, encryption: "none", verifyPeer: false }, array: { transport: "array" }, ...config }, from: { address: "hello@ledger.test", name: "Ledger" } }), "Ledger");

// The message a Mailable makes.
{
  const rendered = await new Invoice().render("Ledger");

  check("attachData: the bytes in base64, named, typed by its extension", rendered.attachments[0].name == "INV-0010.pdf" && rendered.attachments[0].type == "application/pdf" && Buffer.from(rendered.attachments[0].content, "base64").equals(pdf));
  check("attach: a file read from its path, named as it is there, typed by its extension", rendered.attachments[1].name == "statement.csv" && rendered.attachments[1].type == "text/csv" && Buffer.from(rendered.attachments[1].content, "base64").toString() == "Code,Account\r\n1000,Cash\r\n");
  check("…the files are read afresh each time it's built", (await new Invoice().render()).attachments.length == 2 && (await new Invoice().render()).attachments.length == 2);
  check("types by extension, and the octet-stream for what isn't known", typeOfName("a.PDF") == "application/pdf" && typeOfName("report.xlsx").includes("spreadsheetml") && typeOfName("a.weird") == "application/octet-stream");

  const note = new MailMessage().subject("Statement").attachData("a,b", "s.csv").attach(join(folder, "statement.csv"), { as: "renamed.csv", mime: "text/csv" });
  const made = await note.render();

  check("a MailMessage attaches too, say again each time it's rendered", made.attachments.map(file => file.name).join() == "s.csv,renamed.csv" && (await note.render()).attachments.length == 2);
}

// Refused: a name that would write a header or a path, a type that isn't one, too much, a file that isn't there.
{
  class Bad extends Mailable {
    constructor(use) { super(); this.use = use; }
    build() { this.subject("Bad"); this.use(this); }
  }

  check("a name with a line break is refused, as is one with a path", /one line/.test((await failure(() => new Bad(mail => mail.attachData("x", "a\r\nBcc: x@y.test")).render()))?.message) && /no path/.test((await failure(() => new Bad(mail => mail.attachData("x", "../secret.txt")).render()))?.message));
  check("a type that isn't one is refused", /application\/pdf/.test((await failure(() => new Bad(mail => mail.attachData("x", "a.txt", { mime: "text/plain\r\nX: y" })).render()))?.message));
  check("more than the most a mail may carry is refused when it's built", /a mail may carry 10 MiB/.test((await failure(() => new Bad(mail => mail.attachData(Buffer.alloc(MOST_ATTACHMENT_BYTES + 1), "big.bin")).render()))?.message));
  check("a file that isn't there says so", (await failure(() => new Bad(mail => mail.attach(join(folder, "nope.pdf"))).render()))?.code == "ENOENT");
}

// Over SMTP.
{
  const server = await mailServer();
  const mailer = mailerFor(server).mailer("smtp");

  await mailer.to(ama).send(new Invoice());

  const body = server.received.messages[0].body;
  const head = body.slice(0, body.indexOf("\r\n\r\n"));
  const outer = /multipart\/mixed; boundary="([^"]+)"/.exec(head)?.[1];
  const parts = body.split(`--${outer}`).slice(1, -1).map(part => part.replace(/^\r\n/, ""));
  const file = part => ({ head: part.slice(0, part.indexOf("\r\n\r\n")), bytes: Buffer.from(part.slice(part.indexOf("\r\n\r\n") + 4).replace(/\r\n/g, ""), "base64") });

  check("a mail with files is multipart/mixed: the bodies first, then a part for each file", Boolean(outer) && parts.length == 3 && /^Content-Type: multipart\/alternative; boundary=/.test(parts[0]) && /text\/plain/.test(parts[0]) && /text\/html/.test(parts[0]));
  check("…each file: its type and name, as an attachment, in base64 that reads back as the same bytes", /Content-Type: application\/pdf; name="INV-0010.pdf"/.test(file(parts[1]).head) && /Content-Disposition: attachment; filename="INV-0010.pdf"/.test(file(parts[1]).head) && /Content-Transfer-Encoding: base64/.test(file(parts[1]).head) && file(parts[1]).bytes.equals(pdf) && file(parts[2]).bytes.toString() == "Code,Account\r\n1000,Cash\r\n");
  check("…its base64 on lines of 76 or fewer", parts[1].split("\r\n\r\n")[1].split("\r\n").every(line => line.length <= 76));

  await mailer.to(ama).send(new Odd());

  const raw = server.received.messages[1].body;

  check("a name that isn't ASCII is given as RFC 2231 gives it, alone, its quotes and marks percent-encoded", raw.includes("Content-Type: text/plain; name*=UTF-8''%C6%90y%C9%9B%20%22papa%22.txt") && raw.includes("Content-Disposition: attachment; filename*=UTF-8''%C6%90y%C9%9B%20%22papa%22.txt"), raw.match(/Content-Disposition[^\r]*/)?.[0]);
  check("…and a mail with no files is as it was: multipart/alternative", !/multipart\/mixed/.test((await (async () => { await mailer.to(ama).send(new MailMessage().subject("Plain").line("No files.")); return server.received.messages[2].body; })())));

  await server.close();
}

// Kept, queued and logged.
{
  const server = await mailServer();
  const mailers = mailerFor(server);

  await mailers.mailer("array").to(ama).send(new Invoice());
  const kept = mailers.mailer("array").transport.messages;

  check("the array transport keeps them with the message", kept.length == 1 && kept[0].attachments.length == 2);

  const queued = [];
  const queuing = new (class extends (await import("@coven-js/mail")).Mailer {
    queuer(mailable, message) { queued.push(message); return Promise.resolve(); }
  })("array", mailers.mailer("array").transport, { address: "hello@ledger.test", name: "Ledger" }, "Ledger");

  await queuing.to(ama).queue(new Invoice());
  const survived = JSON.parse(JSON.stringify(queued[0]));

  check("a queued message carries its files in its payload, as text that JSON keeps whole", survived.attachments.length == 2 && Buffer.from(survived.attachments[0].content, "base64").equals(pdf));

  const lines = [];
  await new LogTransport(text => lines.push(text)).send({ ...survived, mailable: null });
  check("the log says what was attached, not the bytes", /Attachments: INV-0010\.pdf \(application\/pdf, \d+ bytes\), statement\.csv \(text\/csv, 25 bytes\)/.test(lines.join("")) && !lines.join("").includes(survived.attachments[0].content));

  await server.close();
}
