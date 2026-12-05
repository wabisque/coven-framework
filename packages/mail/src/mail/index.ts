import type Mailable from "#mail/Mailable";

export { default as ArrayTransport } from "#mail/ArrayTransport";
export { default as LogTransport } from "#mail/LogTransport";
export { default as Mail } from "#mail/Mail";
export { default as Mailable } from "#mail/Mailable";
export { default as MailMessage } from "#mail/MailMessage";
export { default as Mailer } from "#mail/Mailer";
export { default as SendQueuedMessage } from "#mail/SendQueuedMessage";
export { default as MailFake } from "#mail/MailFake";
export { default as MailManager } from "#mail/MailManager";
export { default as MailServiceProvider } from "#mail/MailServiceProvider";
export { default as PendingMail } from "#mail/PendingMail";
export { default as SmtpError } from "#mail/SmtpError";
export { default as SmtpTransport } from "#mail/SmtpTransport";

// An email address, with the name shown beside it.
export interface Address {
  readonly address: string;
  readonly name: string | null;
}

// What a recipient can be given as: an address, an Address, or anything with an `email` (and a `name`) — a user.
export type AddressLike = string | Address | { readonly email: string; readonly name?: string | null };

// A file sent with a mail (H44): its name as the reader sees it, its type, and its bytes in base64 — text, so a queued message
// (a JSON payload) carries it as it is.
export interface MailAttachment {
  readonly name: string;
  readonly type: string;
  readonly content: string;
}

// A file a Mailable asked to attach by its path, read when the mail is built.
export interface MailAttachmentFile {
  readonly path: string;
  readonly name: string | null;
  readonly type: string | null;
}

// A message as it's sent (H21): from, to, its subject, and its body as text and as HTML; the Mailable it was
// made from.
export interface Message {
  // The Mailable's class's name, for a log to say what was sent; the Mailable itself, none once it's been queued, since it
  // went as the message it made.
  readonly name: string;
  readonly from: Address;
  readonly replyTo: Address | null;
  readonly to: readonly Address[];
  readonly cc: readonly Address[];
  readonly bcc: readonly Address[];
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  readonly attachments: readonly MailAttachment[];
  readonly mailable: Mailable | null;
}

// A message as it's queued (H28): what a worker sends, the Mailable already built.
export type QueuedMessage = Omit<Message, "mailable">;

// What sends messages: "log" writes them out, "array" keeps them, "smtp" sends them to a mail server.
export interface MailTransport {
  send(message: Message): Promise<void>;
}

// Mail, as `config/mail.ts` gives it, Laravel's config/mail.php's: the mailer used unless another is named, each
// mailer's transport, and who mail is from unless a Mailable says.
export interface MailConfig {
  default: string;
  mailers: Readonly<Record<string, MailerConfig>>;
  from: Address;
}

// A mailer's settings, checked, those left out filled in: the "smtp" one's host and port, how its connection is
// kept private (`tls` from the first byte, as port 465; `starttls` moved into it after greeting, as 587; or
// `none`), who signs in (`username`, `password`, null for no one), how long it waits on the server, the name it
// gives itself (null, this computer's), and whether the server's certificate is checked.
export type MailerConfig = { transport: "log" } | { transport: "array" } | ({ transport: "smtp" } & SmtpConfig);

export interface SmtpConfig {
  host: string;
  port: number;
  encryption: "tls" | "starttls" | "none";
  username: string | null;
  password: string | null;
  timeout: number;
  localDomain: string | null;
  verifyPeer: boolean;
}

// A server's reply: its code, and the words after it, a line each.
export interface SmtpReply {
  code: number;
  lines: string[];
}

// A Mailable's content, as its build() gives it: Laravel's MailMessage lines — a greeting, lines, a button, more
// lines, a salutation — or a text and an HTML body of its own.
export interface MailContent {
  subject: string | null;
  greeting: string | null;
  introLines: string[];
  action: { text: string; url: string } | null;
  outroLines: string[];
  salutation: string | null;
  text: string | null;
  html: string | null;
  // The Mana views the bodies come from (H51), rendered when the mail is, so a queued mail renders as it's sent: `html` from `view`, and `text` from `textView` (the HTML's text unless there is one).
  view: { readonly name: string; readonly data: Readonly<Record<string, unknown>> } | null;
  textView: { readonly name: string; readonly data: Readonly<Record<string, unknown>> } | null;
  from: Address | null;
  replyTo: Address | null;
  attachments: (MailAttachment | MailAttachmentFile)[];
}
