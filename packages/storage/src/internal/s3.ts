import { createHash, createHmac } from "node:crypto";
import StorageError from "#storage/StorageError";

// What an S3 disk needs beyond the driver (H74): signing a request (AWS Signature Version 4, for the `s3` service), writing a name as a URL says it, and reading the XML S3 answers in. Written
// here, not taken from an SDK: Coven asks for no package for it, and a disk that talks to AWS, MinIO, Cloudflare R2 or Spaces needs only these.

export const sha256 = (data: string | Uint8Array): string => createHash("sha256").update(data).digest("hex");

const hmac = (key: string | Uint8Array, data: string): Buffer => createHmac("sha256", key).update(data).digest();

// A name as a URL writes it (RFC 3986): letters, digits and `-._~` as they are, every other byte `%XX`. (`encodeURIComponent` leaves `!'()*`, which a signature must have escaped.)
export function encode(text: string): string {
  try {
    return encodeURIComponent(text).replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  } catch {
    // A lone surrogate half: text no URL can carry.
    throw new StorageError("unsafe_path", "That path has text that can't be written as a name (a half of a character).");
  }
}

// A path with each piece encoded once and the slashes kept: S3 doesn't encode a path twice, as the other AWS services do.
export const encodePath = (path: string): string => path.split("/").map(encode).join("/");

// A query, as it's signed and as it's sent: each name and value encoded, sorted by name and then value, `name=value` joined by `&` (`uploads=` for one with no value).
export function queryString(pairs: readonly (readonly [string, string])[]): string {
  return pairs.map(([name, value]) => [encode(name), encode(value)] as const)
    .sort((left, right) => left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : left[1] < right[1] ? -1 : left[1] > right[1] ? 1 : 0)
    .map(([name, value]) => `${name}=${value}`)
    .join("&");
}

export interface SigningRequest {
  method: string;
  // As it's sent: `host` or `host:port` (a port that isn't the scheme's own).
  host: string;
  // The path as sent, already encoded.
  path: string;
  // `queryString()`'s answer.
  query: string;
  // The headers to send besides Host, x-amz-date and x-amz-content-sha256 (which are added): any name, any case.
  headers: Readonly<Record<string, string>>;
  payloadHash: string;
  region: string;
  key: string;
  secret: string;
  token?: string;
  date: Date;
}

// The headers to send for a request (all of them but Host, which the HTTP client puts in), the last being `authorization`. Every header that's sent is signed, `x-amz-content-sha256` and
// `x-amz-security-token` among them.
export function signed(request: SigningRequest): Record<string, string> {
  const stamp = request.date.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const headers: Record<string, string> = {};

  for(const [name, value] of Object.entries(request.headers))
    headers[name.toLowerCase()] = value;

  headers["x-amz-content-sha256"] = request.payloadHash;
  headers["x-amz-date"] = stamp;

  if(request.token)
    headers["x-amz-security-token"] = request.token;

  const all: Record<string, string> = { ...headers, host: request.host };
  const names = Object.keys(all).sort();
  const list = names.join(";");
  const canonical = [
    request.method,
    request.path,
    request.query,
    names.map(name => `${name}:${all[name]!.trim().replace(/\s+/g, " ")}\n`).join(""),
    list,
    request.payloadHash
  ].join("\n");
  const scope = `${day}/${request.region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, sha256(canonical)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${request.secret}`, day), request.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(toSign).digest("hex");

  headers.authorization = `AWS4-HMAC-SHA256 Credential=${request.key}/${scope}, SignedHeaders=${list}, Signature=${signature}`;

  return headers;
}

// What's between `<name>` and `</name>` the first time, undecoded; null if there's none.
export function tag(xml: string, name: string): string | null {
  return new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml)?.[1] ?? null;
}

// Every one of them.
export function tags(xml: string, name: string): string[] {
  return [...xml.matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "g"))].map(match => match[1]!);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" };

export function unescapeXml(text: string): string {
  return text.replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|([a-z]+));/g, (whole, hex: string | undefined, decimal: string | undefined, named: string | undefined) => {
    if(named)
      return ENTITIES[named] ?? whole;

    return String.fromCodePoint(hex ? parseInt(hex, 16) : parseInt(decimal!, 10));
  });
}

export const escapeXml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// A name S3 gave with `encoding-type=url`: `+` is a space (a plus itself is `%2B`), the rest as a URL's.
export const decodeKey = (text: string): string => decodeURIComponent(text.replace(/\+/g, " "));
