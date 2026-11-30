import { hostname } from "node:os";
import type { Message, SmtpConfig, SmtpReply } from "#mail";
import SmtpConnection from "#mail/SmtpConnection";
import SmtpError from "#mail/SmtpError";
import { dataOf, envelopeAddress, mime } from "#internal/smtp";

// Sends mail to an SMTP server (the "smtp" transport, H21), as Laravel's: a connection for each message — greeted,
// moved into TLS if the mailer says (`starttls`), signed in if it has a username, then who it's from, who it's to,
// the message itself, and goodbye.
export default class SmtpTransport {
  private readonly config: SmtpConfig;

  constructor(config: SmtpConfig) {
    this.config = config;
  }

  async send(message: Message): Promise<void> {
    const { host, port, encryption, timeout, verifyPeer } = this.config;
    const sender = envelopeAddress(message.from.address);
    const recipients = [...new Set([...message.to, ...message.cc, ...message.bcc].map(({ address }) => envelopeAddress(address)))];
    const name = this.config.localDomain || hostname().replace(/[^\w.-]/g, "") || "localhost";
    const connection = await SmtpConnection.open(host, port, { tls: encryption == "tls", verifyPeer, timeout }).catch((error: unknown) => {
      throw this.hinted(error);
    });

    try {
      connection.expect(await connection.reply().catch((error: unknown) => {
        throw this.hinted(error);
      }), [220], "The server's greeting");

      let capabilities = await this.greet(connection, name);

      if(encryption == "starttls") {
        if(!capabilities.has("STARTTLS"))
          throw new SmtpError(`${host} doesn't offer STARTTLS: set the mailer's encryption to "none" to send without it.`);

        await connection.command("STARTTLS", [220]);
        await connection.upgrade(host, verifyPeer);

        capabilities = await this.greet(connection, name);
      }

      if(this.config.username !== null)
        await this.authenticate(connection, capabilities);

      await connection.command(`MAIL FROM:<${sender}>`, [250]);

      for(const recipient of recipients)
        await connection.command(`RCPT TO:<${recipient}>`, [250, 251]);

      await connection.command("DATA", [354]);
      await connection.write(dataOf(mime(message, name)));
      connection.expect(await connection.reply(), [250], "DATA");

      await connection.command("QUIT", [221]).catch(() => undefined);
    } finally {
      connection.destroy();
    }
  }

  // A failure to connect or to be greeted, with what the encryption and the port suggest when they don't go together: TLS
  // from the first byte is port 465's; the others (587, 2525) start in the clear and move into TLS (`starttls`).
  private hinted(error: unknown): unknown {
    const { port, encryption } = this.config;

    if(!(error instanceof SmtpError) || error.code !== null)
      return error;

    const hint = encryption == "tls" && port != 465 && /wrong version number|packet length|EPROTO|ECONNRESET|closed the connection|didn't answer/.test(error.message)
      ? ` Port ${port} probably starts in the clear and moves into TLS: set the mailer's encryption to "starttls" ("tls" is for port 465).`
      : encryption != "tls" && port == 465 && /didn't answer|closed the connection/.test(error.message)
        ? ` Port 465 starts in TLS: set the mailer's encryption to "tls".`
        : "";

    return hint ? new SmtpError(error.message + hint, null, { cause: error }) : error;
  }

  // Says who we are, and learns what the server offers: its extensions, by name, each with what follows it.
  private async greet(connection: SmtpConnection, name: string): Promise<Map<string, string>> {
    const reply: SmtpReply = await connection.command(`EHLO ${name}`, [250]);

    return new Map(reply.lines.slice(1).map((line) => {
      const [key = "", ...rest] = line.trim().split(/\s+/);

      return [key.toUpperCase(), rest.join(" ").toUpperCase()];
    }));
  }

  private async authenticate(connection: SmtpConnection, capabilities: Map<string, string>): Promise<void> {
    const username = this.config.username ?? "";
    const password = this.config.password ?? "";
    const methods = (capabilities.get("AUTH") ?? "").split(" ");
    const encode = (text: string) => Buffer.from(text).toString("base64");

    if(methods.includes("PLAIN"))
      await connection.command(`AUTH PLAIN ${encode(`\0${username}\0${password}`)}`, [235]);
    else if(methods.includes("LOGIN")) {
      await connection.command("AUTH LOGIN", [334]);
      await connection.command(encode(username), [334]);
      await connection.command(encode(password), [235]);
    } else
      throw new SmtpError(`${this.config.host} offers no way to sign in that Coven knows (PLAIN or LOGIN); it offers ${capabilities.get("AUTH") || "none"}.`);
  }
}
