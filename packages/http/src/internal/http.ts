import type { IncomingMessage } from "node:http";
import HttpError from "#http/HttpError";
import Response from "#http/Response";

export async function readBody(incoming: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    let tooLarge = false;

    const cleanup = () => {
      incoming.removeListener("data", onData);
      incoming.removeListener("end", onEnd);
      incoming.removeListener("error", onError);
      incoming.removeListener("aborted", onAborted);
    };

    const onData = (chunk: Buffer | string) => {
      if(tooLarge)
        return;

      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);

      if(size + bytes.length > limit) {
        tooLarge = true;
        chunks.length = 0;
        incoming.removeListener("data", onData);
        settled = true;
        reject(new HttpError(413, "Payload Too Large"));
        incoming.resume();
        return;
      }

      size += bytes.length;
      chunks.push(bytes);
    };

    const onEnd = () => {
      cleanup();

      if(!settled) {
        settled = true;
        resolve(Buffer.concat(chunks, size));
      }
    };

    const onError = (error: Error) => {
      cleanup();

      if(!settled) {
        settled = true;
        reject(error);
      }
    };

    const onAborted = () => {
      cleanup();

      if(!settled) {
        settled = true;
        reject(new Error("The request body was aborted."));
      }
    };

    incoming.on("data", onData);
    incoming.once("end", onEnd);
    incoming.once("error", onError);
    incoming.once("aborted", onAborted);
  });
}

export function parseCookies(header: string | string[] | undefined): Record<string, string> {
  const cookies: Record<string, string> = Object.create(null);
  const value = Array.isArray(header) ? header.join("; ") : header;

  for(const part of value?.split(";") ?? []) {
    const separator = part.indexOf("=");

    if(separator < 1)
      continue;

    const name = part.slice(0, separator).trim();

    if(!name || name == "__proto__" || Object.hasOwn(cookies, name))
      continue;

    const raw = part.slice(separator + 1).trim();

    try {
      cookies[name] = decodeURIComponent(raw);
    } catch(error) {
      if(error instanceof URIError)
        cookies[name] = raw;
      else
        throw error;
    }
  }

  return cookies;
}

export function dataGet(data: unknown, path: string): unknown {
  let value = data;

  for(const key of path.split(".")) {
    if(key == "__proto__" || typeof value != "object" || value === null || !Object.hasOwn(value, key))
      return undefined;

    value = Reflect.get(value, key);
  }

  return value;
}

export function safeValue(value: unknown): unknown {
  if(Array.isArray(value))
    return value.map(safeValue);

  if(typeof value != "object" || value === null)
    return value;

  const safe: Record<string, unknown> = Object.create(null);

  for(const [key, nested] of Object.entries(value))
    if(key != "__proto__")
      safe[key] = safeValue(nested);

  return safe;
}

export function toResponse(value: unknown): Response {
  if(value instanceof Response)
    return value;
  if(value === null || value === undefined)
    return Response.noContent();
  if(typeof value == "string")
    return new Response(value);

  return Response.json(value);
}
