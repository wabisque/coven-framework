import type { MailTransport, Message } from "#mail";
import { formatAddress } from "#internal/mail";

// Writes what's sent out (the "log" transport, H21), as Laravel's log mailer: its headers and its text, to the
// console unless it's given somewhere else — so in development a reset link can be read and followed.
export default class LogTransport implements MailTransport {
  private readonly write: (text: string) => void;

  constructor(write: (text: string) => void = (text) => process.stdout.write(text)) {
    this.write = write;
  }

  async send(message: Message): Promise<void> {
    const headers = [
      `From: ${formatAddress(message.from)}`,
      `To: ${message.to.map(formatAddress).join(", ")}`,
      ...message.cc.length ? [`Cc: ${message.cc.map(formatAddress).join(", ")}`] : [],
      ...message.bcc.length ? [`Bcc: ${message.bcc.map(formatAddress).join(", ")}`] : [],
      ...message.replyTo ? [`Reply-To: ${formatAddress(message.replyTo)}`] : [],
      `Subject: ${message.subject}`,
      ...message.attachments.length ? [`Attachments: ${message.attachments.map(({ name, type, content }) => `${name} (${type}, ${Buffer.byteLength(content, "base64")} bytes)`).join(", ")}`] : [],
    ];

    this.write(`---- Mail (${message.name}) ----\n${headers.join("\n")}\n\n${message.text}---- End of mail ----\n`);
  }
}
