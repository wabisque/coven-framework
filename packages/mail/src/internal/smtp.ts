import { randomBytes } from "node:crypto";
import type { Address, Message } from "#mail";

// An SMTP envelope's address: plain ASCII, as SMTP carries without SMTPUTF8, which many servers lack.
export function envelopeAddress(address: string): string {
  if(!/^[\x21-\x7e]+$/.test(address))
    throw new Error(`"${address}" has characters SMTP can't carry in an address: use its ASCII form.`);

  return address;
}

// Text as RFC 2047 encoded words (=?UTF-8?B?…?=), each short enough for a header line and cut between
// characters, never inside one.
export function encodeWords(text: string): string {
  const words: string[] = [];
  let current = "";

  for(const character of text) {
    if(current && Buffer.byteLength(current + character) > 45) {
      words.push(current);
      current = "";
    }

    current += character;
  }

  if(current)
    words.push(current);

  return words.map((word) => `=?UTF-8?B?${Buffer.from(word).toString("base64")}?=`).join(" ");
}

const isAscii = (text: string) => /^[\x20-\x7e]*$/.test(text);

// A person's name in a header: as it is if it's plain, quoted if it holds what has a meaning in an address, encoded
// if it isn't ASCII.
export function phrase(name: string): string {
  if(!isAscii(name))
    return encodeWords(name);

  return /[()<>[\]:;@\\,."]/.test(name) ? `"${name.replace(/(["\\])/g, "\\$1")}"` : name;
}

export function mailbox({ address, name }: Address): string {
  return name ? `${phrase(name)} <${address}>` : address;
}

// A header written on lines of 78 characters or fewer, folded at spaces as RFC 5322 allows.
export function header(name: string, value: string): string {
  const lines: string[] = [];
  let line = `${name}:`;

  for(const word of value.split(" ")) {
    if(line.length + 1 + word.length > 76 && line.trim() != `${name}:`) {
      lines.push(line);
      line = ` ${word}`;
    } else
      line += ` ${word}`;
  }

  lines.push(line);

  return lines.join("\r\n");
}

// Text in base64, in lines of 76.
function base64(text: string): string {
  return (Buffer.from(text).toString("base64").match(/.{1,76}/g) ?? []).join("\r\n");
}

// A file's name in a header: as it is, quoted, if it's plain; if it isn't, as RFC 2231 gives it (`filename*=UTF-8''…`) alone — mail clients that
// read the starred form read it first, and a plain form beside it is what some of them show instead.
function filename(parameter: string, name: string): string {
  if(isAscii(name))
    return `${parameter}="${name.replace(/(["\\])/g, "\\$1")}"`;

  return `${parameter}*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}

// A message as it goes after DATA: its headers, then its text and its HTML as the two sides of a
// multipart/alternative, each in base64, so what's in them (any language, any length of line) arrives as written — and, if it
// carries files, that inside a multipart/mixed with each file after it, in base64. A Bcc is not among the headers: the envelope
// is who it goes to, and a header would tell the others.
export function mime(message: Message, domain: string, now = new Date()): string {
  const boundary = `=_coven_${randomBytes(12).toString("hex")}`;
  const outer = `=_coven_${randomBytes(12).toString("hex")}`;
  const sender = message.from.address;
  const mixed = message.attachments.length > 0;
  const headers = [
    header("Date", now.toUTCString().replace("GMT", "+0000")),
    header("Message-ID", `<${randomBytes(16).toString("hex")}@${sender.slice(sender.lastIndexOf("@") + 1) || domain}>`),
    header("From", mailbox(message.from)),
    header("To", message.to.map(mailbox).join(", ")),
    ...message.cc.length ? [header("Cc", message.cc.map(mailbox).join(", "))] : [],
    ...message.replyTo ? [header("Reply-To", mailbox(message.replyTo))] : [],
    header("Subject", isAscii(message.subject) ? message.subject : encodeWords(message.subject)),
    "MIME-Version: 1.0",
    `Content-Type: ${mixed ? "multipart/mixed" : "multipart/alternative"}; boundary="${mixed ? outer : boundary}"`,
  ];
  const part = (type: string, body: string) => [`--${boundary}`, `Content-Type: ${type}; charset=utf-8`, "Content-Transfer-Encoding: base64", "", base64(body)].join("\r\n");
  const bodies = [part("text/plain", message.text), part("text/html", message.html), `--${boundary}--`];

  if(!mixed)
    return [headers.join("\r\n"), "", ...bodies, ""].join("\r\n");

  const files = message.attachments.map(({ name, type, content }) => [
    `--${outer}`,
    `Content-Type: ${type}; ${filename("name", name)}`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; ${filename("filename", name)}`,
    "",
    (content.match(/.{1,76}/g) ?? []).join("\r\n"),
  ].join("\r\n"));

  return [headers.join("\r\n"), "", `--${outer}`, `Content-Type: multipart/alternative; boundary="${boundary}"`, "", ...bodies, ...files, `--${outer}--`, ""].join("\r\n");
}

// A message as sent after DATA: a line that starts with a dot gets another, so the server doesn't take it for the
// end (RFC 5321's transparency), then the line with only a dot.
export function dataOf(body: string): string {
  return `${body.replace(/\r?\n/g, "\r\n").replace(/(^|\r\n)\./g, "$1..")}${body.endsWith("\n") ? "" : "\r\n"}.\r\n`;
}

// Whether a host is this computer, where a password may go in the clear.
export function isLocal(host: string): boolean {
  return host == "localhost" || host == "::1" || host == "[::1]" || /^127\./.test(host);
}
