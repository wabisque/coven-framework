import type { Application } from "@hex-js/foundation";
import type { Address, AddressLike, MailConfig, MailContent } from "#mail";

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
    from: null,
    replyTo: null,
  };
}

// A Mailable's text body: its own, or its lines as Laravel's MailMessage writes them — the greeting, the lines, the
// button as its text and URL, the lines after, the salutation.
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

// A Mailable's HTML body: its own, or its lines in a plain layout of Hex's — the app's name, the greeting, the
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
    from = { address: "hello@example.com", name: "Hex" },
  } = config;

  if(!isRecord(mailers))
    throw new Error("The mail configuration's mailers must be an object of each mailer's settings.");

  const checked: Record<string, { transport: "log" | "array" }> = {};

  for(const [key, settings] of Object.entries(mailers)) {
    const transport = isRecord(settings) ? settings.transport : undefined;

    if(transport !== "log" && transport !== "array")
      throw new Error(`The mail configuration's mailers.${key}.transport must be "log" or "array", the ones there are for now.`);

    checked[key] = { transport };
  }

  if(typeof name != "string" || !(name in checked))
    throw new Error(`The mail configuration's default must name one of its mailers (${Object.keys(checked).join(", ")}).`);

  if(!isRecord(from) || typeof from.address != "string" || (from.name !== undefined && from.name !== null && typeof from.name != "string"))
    throw new Error("The mail configuration's from must be { address, name }, who mail is from.");

  return { default: name, mailers: checked, from: addressOf({ address: from.address, name: from.name ?? null }) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value == "object" && value !== null && !Array.isArray(value);
}
