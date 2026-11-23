import type Mailable from "#mail/Mailable";

export { default as ArrayTransport } from "#mail/ArrayTransport";
export { default as LogTransport } from "#mail/LogTransport";
export { default as Mail } from "#mail/Mail";
export { default as Mailable } from "#mail/Mailable";
export { default as Mailer } from "#mail/Mailer";
export { default as MailFake } from "#mail/MailFake";
export { default as MailManager } from "#mail/MailManager";
export { default as MailServiceProvider } from "#mail/MailServiceProvider";
export { default as PendingMail } from "#mail/PendingMail";

// An email address, with the name shown beside it.
export interface Address {
  readonly address: string;
  readonly name: string | null;
}

// What a recipient can be given as: an address, an Address, or anything with an `email` (and a `name`) — a user.
export type AddressLike = string | Address | { readonly email: string; readonly name?: string | null };

// A message as it's sent (H21): from, to, its subject, and its body as text and as HTML; the Mailable it was
// made from.
export interface Message {
  readonly from: Address;
  readonly replyTo: Address | null;
  readonly to: readonly Address[];
  readonly cc: readonly Address[];
  readonly bcc: readonly Address[];
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  readonly mailable: Mailable;
}

// What sends messages: "log" writes them out, "array" keeps them. SMTP comes before Ledger goes live.
export interface MailTransport {
  send(message: Message): Promise<void>;
}

// Mail, as `config/mail.ts` gives it, Laravel's config/mail.php's: the mailer used unless another is named, each
// mailer's transport, and who mail is from unless a Mailable says.
export interface MailConfig {
  default: string;
  mailers: Readonly<Record<string, { transport: "log" | "array" }>>;
  from: Address;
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
  from: Address | null;
  replyTo: Address | null;
}
