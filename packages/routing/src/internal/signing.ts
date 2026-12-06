import { createHmac, timingSafeEqual } from "node:crypto";
import { Config } from "@coven-js/config";
import type { Container } from "@coven-js/container";

// The app's key (H22): `config("app.key")`, from APP_KEY — `base64:` and 32 or more bytes, as `coven
// key:generate` writes it, or text that long. What signed URLs are signed with.
export function appKey(app: Container): Buffer {
  const key = app.make(Config).get("app.key");

  if(typeof key != "string" || !key)
    throw new Error("The app has no key to sign with: run `coven key:generate`, which sets APP_KEY in .env.");

  const bytes = key.startsWith("base64:") ? Buffer.from(key.slice(7), "base64") : Buffer.from(key, "utf8");

  if(bytes.length < 32)
    throw new Error("The app's key is too short to sign with: run `coven key:generate` for one of 32 bytes.");

  return bytes;
}

// What's signed of a URL (H22): its path and its query, the signature left out and the rest in order of their
// names — the host isn't, Laravel's `signed:relative`, so a signature checks however the request arrives.
export function signable(path: string, query: URLSearchParams): string {
  const rest = [...query]
    .filter(([name]) => name != "signature")
    .sort(([first], [second]) => first < second ? -1 : first > second ? 1 : 0);
  const search = new URLSearchParams(rest).toString();

  return search ? `${path}?${search}` : path;
}

export function signatureOf(key: Buffer, text: string): string {
  return createHmac("sha256", key).update(text).digest("hex");
}

// Whether a path and query carry a signature of them, and, with `expires`, one not yet passed.
export function validSignature(key: Buffer, path: string, query: URLSearchParams): boolean {
  const given = Buffer.from(query.get("signature") ?? "");
  const expected = Buffer.from(signatureOf(key, signable(path, query)));
  const expires = query.get("expires");

  if(given.length != expected.length || !timingSafeEqual(given, expected))
    return false;

  return expires === null || (/^\d+$/.test(expires) && Number(expires) > Math.floor(Date.now() / 1000));
}

// Adds `signature` to a path made by the router (with `expires` in it already, when it has one).
export function signPath(key: Buffer, path: string): string {
  const url = new URL(path, "http://localhost");
  const signature = signatureOf(key, signable(url.pathname, url.searchParams));

  url.searchParams.set("signature", signature);

  return `${url.pathname}${url.search}`;
}
