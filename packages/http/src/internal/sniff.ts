// What a file is, from its own first bytes (H67): its kind, its extension and, for pictures, its size in pixels. A client's say about its file (the name, the `Content-Type`) is only
// ever a claim, so nothing decides by it: a `.jpg` that begins `%PDF-` is a PDF.

export interface Sniffed {
  readonly type: string;
  readonly extension: string;
  readonly width: number | null;
  readonly height: number | null;
}

const UNKNOWN: Sniffed = { type: "application/octet-stream", extension: "", width: null, height: null };

const kind = (type: string, extension: string, width: number | null = null, height: number | null = null): Sniffed => ({ type, extension, width, height });

// Plain text the client's extension may name, as that is all that says what the text is (a CSV and a note look alike).
const TEXTS: Readonly<Record<string, string>> = {
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  txt: "text/plain",
  md: "text/markdown",
  json: "application/json",
  log: "text/plain",
};

// Old Office files share one container; the client's extension says which of these it is.
const OLD_OFFICE: Readonly<Record<string, string>> = {
  doc: "application/msword",
  xls: "application/vnd.ms-excel",
  ppt: "application/vnd.ms-powerpoint",
};

const OFFICE: ReadonlyArray<readonly [string, string, string]> = [
  ["word/", "docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  ["xl/", "xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  ["ppt/", "pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
];

const startsWith = (head: Buffer, bytes: readonly number[], at = 0) => bytes.every((byte, index) => head[at + index] === byte);

// A JPEG's size is in its first "start of frame" segment, after any number of others (a camera's metadata is often most of the first few kilobytes).
function jpeg(head: Buffer): Sniffed {
  let at = 2;

  while(at + 9 < head.length) {
    if(head[at] !== 0xff) {
      at += 1;
      continue;
    }

    const marker = head[at + 1] ?? 0;

    if(marker == 0xff) {
      at += 1;
      continue;
    }

    // Markers with no length: padding, restarts, and the start of the image.
    if(marker == 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      at += 2;
      continue;
    }

    const length = head.readUInt16BE(at + 2);

    // A start of frame: not DHT (c4), JPG (c8) or DAC (cc).
    if(marker >= 0xc0 && marker <= 0xcf && marker != 0xc4 && marker != 0xc8 && marker != 0xcc)
      return kind("image/jpeg", "jpg", head.readUInt16BE(at + 7), head.readUInt16BE(at + 5));

    if(length < 2)
      break;

    at += 2 + length;
  }

  return kind("image/jpeg", "jpg");
}

function webp(head: Buffer): Sniffed {
  const chunk = head.toString("latin1", 12, 16);

  if(chunk == "VP8 " && head.length >= 30 && startsWith(head, [0x9d, 0x01, 0x2a], 23))
    return kind("image/webp", "webp", head.readUInt16LE(26) & 0x3fff, head.readUInt16LE(28) & 0x3fff);

  if(chunk == "VP8L" && head.length >= 25 && head[20] === 0x2f) {
    const bits = head.readUInt32LE(21);

    return kind("image/webp", "webp", (bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
  }

  if(chunk == "VP8X" && head.length >= 30)
    return kind("image/webp", "webp", 1 + head.readUIntLE(24, 3), 1 + head.readUIntLE(27, 3));

  return kind("image/webp", "webp");
}

// A ZIP is a Word, Excel or PowerPoint file if its entries are in those folders; the entries' names are written in the clear.
function zip(head: Buffer): Sniffed {
  const names = head.toString("latin1");

  if(names.includes("[Content_Types].xml"))
    for(const [folder, extension, type] of OFFICE)
      if(names.includes(folder))
        return kind(type, extension);

  if(names.includes("mimetypeapplication/vnd.oasis.opendocument.text"))
    return kind("application/vnd.oasis.opendocument.text", "odt");

  if(names.includes("mimetypeapplication/vnd.oasis.opendocument.spreadsheet"))
    return kind("application/vnd.oasis.opendocument.spreadsheet", "ods");

  return kind("application/zip", "zip");
}

// Text, when the first bytes are printable UTF-8 with no NUL. Whether it's a page of markup that would run in a browser is the one thing sniffed from it: SVG.
function text(head: Buffer, clientExtension: string): Sniffed {
  if(head.includes(0))
    return UNKNOWN;

  const decoded = head.toString("utf8");

  // A broken character at the end of the head is only where it was cut; anywhere else, it's not text.
  const clean = decoded.replace(/�$/u, "");

  if(clean.includes("�") || /[\u0000-\u0008\u000E-\u001F]/u.test(clean))
    return UNKNOWN;

  const lead = clean.replace(/^﻿/u, "").trimStart().toLowerCase();

  if(lead.startsWith("<svg") || (lead.startsWith("<?xml") && lead.includes("<svg")))
    return kind("image/svg+xml", "svg");

  if(lead.startsWith("<!doctype html") || lead.startsWith("<html"))
    return kind("text/html", "html");

  const type = TEXTS[clientExtension];

  return type === undefined ? kind("text/plain", "txt") : kind(type, clientExtension);
}

// What the first bytes of a file (as many as are kept: 64 KiB) say it is; `clientExtension` only settles what the bytes can't (a CSV from a note, a `.doc` from a `.xls`).
export function sniff(head: Buffer, clientExtension: string): Sniffed {
  if(head.length == 0)
    return UNKNOWN;

  if(startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return head.length >= 24 ? kind("image/png", "png", head.readUInt32BE(16), head.readUInt32BE(20)) : kind("image/png", "png");

  if(startsWith(head, [0xff, 0xd8, 0xff]))
    return jpeg(head);

  if(head.toString("latin1", 0, 6) == "GIF87a" || head.toString("latin1", 0, 6) == "GIF89a")
    return head.length >= 10 ? kind("image/gif", "gif", head.readUInt16LE(6), head.readUInt16LE(8)) : kind("image/gif", "gif");

  if(head.toString("latin1", 0, 4) == "RIFF" && head.toString("latin1", 8, 12) == "WEBP")
    return webp(head);

  if(head.toString("latin1", 0, 2) == "BM" && head.length >= 26)
    return kind("image/bmp", "bmp", head.readInt32LE(18), Math.abs(head.readInt32LE(22)));

  if(head.toString("latin1", 4, 8) == "ftyp") {
    const brand = head.toString("latin1", 8, 12);

    if(["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand))
      return kind("image/heic", "heic");
  }

  if(head.toString("latin1", 0, 5) == "%PDF-")
    return kind("application/pdf", "pdf");

  if(startsWith(head, [0x50, 0x4b, 0x03, 0x04]))
    return zip(head);

  if(startsWith(head, [0x1f, 0x8b]))
    return kind("application/gzip", "gz");

  if(startsWith(head, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    const type = OLD_OFFICE[clientExtension];

    return type === undefined ? kind("application/x-ole-storage", "") : kind(type, clientExtension);
  }

  return text(head, clientExtension);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let value = n;

  for(let bit = 0; bit < 8; bit += 1)
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;

  return value >>> 0;
});

// A PNG chunk's checksum (CRC-32).
export function crc32(bytes: Buffer): number {
  let value = 0xffffffff;

  for(const byte of bytes)
    value = (CRC_TABLE[(value ^ byte) & 0xff] ?? 0) ^ (value >>> 8);

  return (value ^ 0xffffffff) >>> 0;
}
