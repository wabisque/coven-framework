import type { Application } from "@coven-js/foundation";
import { Config } from "@coven-js/config";
import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import type { Address, AddressLike, MailAttachment, MailAttachmentFile, MailConfig, MailContent, MailerConfig } from "#mail";
import { isLocal } from "#internal/smtp";

let facadeApp: Application | null = null;

// The app the Mail facade sends through: the one that last registered MailServiceProvider.
export function setMailApplication(app: Application) {
  facadeApp = app;
}

export function mailApplication() {
  if(!facadeApp)
    throw new Error("Mail has no app to send through: register MailServiceProvider with the app first.");

  return facadeApp;
}

// A recipient as an Address: an address checked to be one, on one line — a line break in a header would let a
// recipient's name write headers of its own.
export function addressOf(value: AddressLike): Address {
  const address = typeof value == "string" ? value : "address" in value ? value.address : value.email;
  const name = typeof value == "string" ? null : value.name ?? null;

  if(!/^[^\s@<>]+@[^\s@<>]+$/.test(address))
    throw new Error(`"${address}" isn't an email address.`);

  if(name !== null && /[\r\n]/.test(name))
    throw new Error(`The name of ${address} can't have a line break in it.`);

  return { address, name };
}

export function formatAddress({ address, name }: Address) {
  return name ? `${name} <${address}>` : address;
}

// A Mailable's content, empty, as each render starts from.
export function emptyContent(): MailContent {
  return {
    subject: null,
    greeting: null,
    introLines: [],
    action: null,
    outroLines: [],
    salutation: null,
    text: null,
    html: null,
    view: null,
    textView: null,
    from: null,
    replyTo: null,
    attachments: [],
  };
}

// What a message may carry in files: 10 MiB in all, before base64. A mail server refuses more (many at 25 MB, after the encoding
// has added a third), and a queued message holds its files in its payload.
export const MOST_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const TYPES: Readonly<Record<string, string>> = {
  ".pdf": "application/pdf",
  ".csv": "text/csv",
  ".txt": "text/plain",
  ".html": "text/html",
  ".json": "application/json",
  ".zip": "application/zip",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

// A file's type, by its extension; bytes of no kind Coven knows are `application/octet-stream`.
export function typeOfName(name: string): string {
  return TYPES[extname(name).toLowerCase()] ?? "application/octet-stream";
}

// A file to send, checked: a name of one line (it goes into a header), no path in it, and a type of the form a header can hold.
export function attachmentOf(name: string, data: string | Uint8Array, type: string | null): MailAttachment {
  if(!name || /[\r\n\0/\\]/.test(name))
    throw new Error(`An attachment's name must be a file's name, on one line and with no path in it: ${JSON.stringify(name)}.`);

  if(type !== null && !/^[\w.+-]+\/[\w.+-]+$/.test(type))
    throw new Error(`The type of the attachment ${name} must be as "application/pdf": ${JSON.stringify(type)}.`);

  return { name, type: type ?? typeOfName(name), content: Buffer.from(data).toString("base64") };
}

// A Mailable's files as attachments: those it gave bytes of, and those it gave a path to, read now. Too much to send is an error here,
// not a mail server's, minutes later.
export async function attachmentsOf(items: readonly (MailAttachment | MailAttachmentFile)[]): Promise<MailAttachment[]> {
  const attachments: MailAttachment[] = [];

  for(const item of items)
    attachments.push("path" in item ? attachmentOf(item.name ?? basename(item.path), await readFile(item.path), item.type) : item);

  const bytes = attachments.reduce((total, { content }) => total + Buffer.byteLength(content, "base64"), 0);

  if(bytes > MOST_ATTACHMENT_BYTES)
    throw new Error(`The attachments come to ${(bytes / 1024 / 1024).toFixed(1)} MiB; a mail may carry ${MOST_ATTACHMENT_BYTES / 1024 / 1024} MiB at most. Send a link instead.`);

  return attachments;
}

// A Mailable's text body: its own, or its lines as Laravel's MailMessage writes them — the greeting, the lines, the
// button as its text and URL, the lines after, the salutation.
// The text of an HTML body (H51), for the plain alternative a mail needs beside it: no head, style or script; a link as `text (address)`; a line break at each break, paragraph, heading, list item and table row;
// the entities that mail has decoded; blank lines no more than one.
export function htmlToText(html: string): string {
  return html
    .replace(/<(head|style|script|title)[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => label.replace(/<[^>]+>/g, "").trim() === href ? href : `${label} (${href})`)
    .replace(/<(br|hr)\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|table|ul|ol|blockquote)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .split("\n").map(line => line.trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim() + "\n";
}

export function renderText(content: MailContent, appName: string): string {
  if(content.text !== null)
    return content.text;

  return [
    content.greeting ?? "Hello!",
    ...content.introLines,
    ...content.action ? [`${content.action.text}: ${content.action.url}`] : [],
    ...content.outroLines,
    content.salutation ?? `Regards,\n${appName}`,
  ].join("\n\n") + "\n";
}

// A Mailable's HTML body: its own, or its lines in a plain layout of Coven's — the app's name, the greeting, the
// lines, a button, the lines after, the salutation, and the button's URL written out for a mail client that
// won't show the button. Everything given is escaped.
export function renderHtml(content: MailContent, appName: string): string {
  if(content.html !== null)
    return content.html;

  const paragraph = (text: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#3d4852">${lines(text)}</p>`;
  const action = content.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px auto"><tr><td style="border-radius:6px;background:#2d3748">`
      + `<a href="${escape(content.action.url)}" style="display:inline-block;padding:10px 20px;color:#ffffff;font-size:16px;text-decoration:none">${escape(content.action.text)}</a>`
      + "</td></tr></table>"
    : "";
  const subcopy = content.action
    ? `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e8e5ef;font-size:13px;line-height:1.5;color:#718096">`
      + `If the "${escape(content.action.text)}" button doesn't work, copy this address into your browser: `
      + `<a href="${escape(content.action.url)}" style="color:#3869d4;word-break:break-all">${escape(content.action.url)}</a></p>`
    : "";

  return "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\">"
    + `<title>${escape(content.subject ?? "")}</title></head>`
    + `<body style="margin:0;padding:32px 16px;background:#edf2f7;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">`
    + `<div style="max-width:570px;margin:0 auto"><p style="margin:0 0 24px;text-align:center;font-size:19px;font-weight:bold;color:#3d4852">${escape(appName)}</p>`
    + `<div style="padding:32px;border-radius:8px;background:#ffffff">`
    + `<h1 style="margin:0 0 16px;font-size:18px;color:#3d4852">${escape(content.greeting ?? "Hello!")}</h1>`
    + content.introLines.map(paragraph).join("")
    + action
    + content.outroLines.map(paragraph).join("")
    + paragraph(content.salutation ?? `Regards,\n${appName}`)
    + subcopy
    + "</div></div></body></html>\n";
}

// Text for HTML: escaped, its line breaks kept.
function lines(text: string) {
  return escape(text).replaceAll("\n", "<br>");
}

function escape(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

// The mail configuration, checked; with none, a "log" mailer and an "array" one, from hello@example.com.
export function mailConfigOf(value: unknown): MailConfig {
  const config = value === undefined ? {} : value;

  if(!isRecord(config))
    throw new Error("The mail configuration must be an object: config/mail.ts's default export.");

  const {
    default: name = "log",
    mailers = { log: { transport: "log" }, array: { transport: "array" } },
    from = { address: "hello@example.com", name: "Coven" },
  } = config;

  if(!isRecord(mailers))
    throw new Error("The mail configuration's mailers must be an object of each mailer's settings.");

  const checked: Record<string, MailerConfig> = {};

  for(const [key, settings] of Object.entries(mailers))
    checked[key] = mailerConfigOf(key, settings);

  if(typeof name != "string" || !(name in checked))
    throw new Error(`The mail configuration's default must name one of its mailers (${Object.keys(checked).join(", ")}).`);

  if(!isRecord(from) || typeof from.address != "string" || (from.name !== undefined && from.name !== null && typeof from.name != "string"))
    throw new Error("The mail configuration's from must be { address, name }, who mail is from.");

  return { default: name, mailers: checked, from: addressOf({ address: from.address, name: from.name ?? null }) };
}

// A mailer's settings, checked: "log" and "array" need none; "smtp" needs a host, and has defaults for the rest.
function mailerConfigOf(key: string, settings: unknown): MailerConfig {
  const transport = isRecord(settings) ? settings.transport : undefined;

  if(!isRecord(settings) || (transport !== "log" && transport !== "array" && transport !== "smtp"))
    throw new Error(`The mail configuration's mailers.${key}.transport must be "log", "array" or "smtp".`);

  if(transport != "smtp")
    return { transport };

  const at = `The mail configuration's mailers.${key}`;
  const text = (name: string, value: unknown): string | null => {
    if(value === undefined || value === null || value === "")
      return null;

    if(typeof value != "string")
      throw new Error(`${at}.${name} must be text.`);

    return value;
  };
  const host = text("host", settings.host);

  if(host === null)
    throw new Error(`${at}.host is needed: the mail server's, as smtp.example.com.`);

  const port = settings.port === undefined || settings.port === null || settings.port === "" ? 587 : Number(settings.port);

  if(!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(`${at}.port must be a port, 1 to 65535.`);

  const given = text("encryption", settings.encryption);

  if(given !== null && given != "tls" && given != "starttls" && given != "none")
    throw new Error(`${at}.encryption must be "tls", "starttls" or "none".`);

  const username = text("username", settings.username);
  // By the port unless it's said: 465 is TLS; with a password to send, any other is STARTTLS (Mailtrap's 2525, 587, 25);
  // without one, 587 is and any other isn't (a mail catcher's 1025).
  const encryption = given ?? (port == 465 ? "tls" : port == 587 || username !== null ? "starttls" : "none");
  const password = text("password", settings.password);
  const timeout = settings.timeout === undefined || settings.timeout === null || settings.timeout === "" ? 30 : Number(settings.timeout);

  if(!Number.isFinite(timeout) || timeout <= 0)
    throw new Error(`${at}.timeout must be the seconds to wait on the server, more than 0.`);

  if(settings.verifyPeer !== undefined && typeof settings.verifyPeer != "boolean")
    throw new Error(`${at}.verifyPeer must be true or false.`);

  if(username !== null && encryption == "none" && !isLocal(host))
    throw new Error(`${at} would send its password to ${host} with no encryption: set encryption to "starttls" or "tls".`);

  return { transport, host, port, encryption, username, password: username === null ? null : password ?? "", timeout: timeout * 1000, localDomain: text("localDomain", settings.localDomain), verifyPeer: settings.verifyPeer ?? true };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value == "object" && value !== null && !Array.isArray(value);
}

export function appNameOf(config: Config) {
  const name = config.get("app.name");

  return typeof name == "string" && name ? name : "Coven";
}
