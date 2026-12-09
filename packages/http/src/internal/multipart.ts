import { randomBytes } from "node:crypto";
import type { FileHandle } from "node:fs/promises";
import { mkdir, mkdtemp, open, rm } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { join } from "node:path";
import HttpError from "#http/HttpError";
import UploadedFile from "#http/UploadedFile";
import { nullObject } from "#internal/http";

// What a multipart body (a form with files, `multipart/form-data`) may be (H67). The bytes of its text fields count toward `maxFieldBytes` (the kernel's maxBodyBytes); the whole body is
// capped by `maxBytes`; a file up to `memoryBytes` stays in memory, and a larger one is written to a temporary file as it arrives, so a request never holds more than
// `maxFiles × memoryBytes` of files at once. `tempPath` is where the request's temporary folder is made.
export interface MultipartLimits {
  maxBytes: number;
  maxFieldBytes: number;
  maxFiles: number;
  memoryBytes: number;
  tempPath: string;
}

// The most of a file kept to say what it is: the picture header, the zip's names, the start of the text.
export const HEAD_BYTES = 65_536;

// The most a part's headers may be, and the most text fields a body may have.
const MAX_HEADER_BYTES = 16_384;
const MAX_FIELDS = 1000;
// What a file name may be, in characters.
const MAX_NAME = 255;

// A request's temporary folder: made when a file first needs it, private to the process's user, and removed with everything in it when the request is answered.
export class Spool {
  private readonly base: string;
  private directory: string | null = null;
  private count = 0;

  constructor(base: string) {
    this.base = base;
  }

  async next(): Promise<string> {
    if(this.directory === null) {
      await mkdir(this.base, { recursive: true, mode: 0o700 });
      this.directory = await mkdtemp(join(this.base, "upload-"));
    }

    this.count += 1;

    return join(this.directory, `${this.count}-${randomBytes(8).toString("hex")}`);
  }

  async remove(): Promise<void> {
    const directory = this.directory;

    this.directory = null;

    if(directory !== null)
      await rm(directory, { recursive: true, force: true });
  }
}

// The boundary a multipart Content-Type names, or null if it isn't multipart/form-data. A boundary is 1 to 70 characters (RFC 2046) that a body can't be confused by.
export function boundaryOf(header: string | undefined): string | null | undefined {
  if(header === undefined)
    return undefined;

  const [type, ...parameters] = header.split(";");

  if(type?.trim().toLowerCase() != "multipart/form-data")
    return undefined;

  for(const parameter of parameters) {
    const match = /^\s*boundary\s*=\s*(?:"([^"]{1,70})"|([^\s";,]{1,70}))\s*$/i.exec(parameter);
    const value = match?.[1] ?? match?.[2];

    if(value !== undefined && !/[\r\n]/.test(value) && !value.endsWith(" "))
      return value;
  }

  return null;
}

type Phase = "preamble" | "boundary" | "headers" | "body" | "done";

interface Part {
  name: string;
  filename: string | null;
  type: string;
}

// Reads a multipart body as it arrives, once (the delimiter is searched for across chunk edges), giving the text fields and the files as the input they are — a key given more than
// once, or ending `[]`, is a list — and refusing what's malformed (400) or over a limit (413). A file is judged by its bytes later (UploadedFile); nothing here trusts what the client
// said of it. If it fails, whatever it wrote is removed.
export async function readMultipart(incoming: IncomingMessage, boundary: string, limits: MultipartLimits, spool: Spool): Promise<Record<string, unknown>> {
  const declared = Number(incoming.headers["content-length"]);

  if(Number.isFinite(declared) && declared > limits.maxBytes)
    throw tooLarge();

  const delimiter = Buffer.from(`\r\n--${boundary}`, "latin1");
  const values = nullObject();
  const lists = new Set<string>();
  let phase: Phase = "preamble";
  let carry: Buffer = Buffer.from("\r\n", "latin1");
  let total = 0;
  let fields = 0;
  let files = 0;
  let fieldBytes = 0;
  let part: Part | null = null;
  let text: Buffer[] = [];
  let memory: Buffer[] = [];
  let size = 0;
  let head: Buffer[] = [];
  let headBytes = 0;
  let handle: FileHandle | null = null;
  let path: string | null = null;

  const add = (name: string, value: unknown) => {
    const forced = name.endsWith("[]");
    const key = forced ? name.slice(0, -2) : name;

    if(key == "__proto__" || key == "")
      return;

    const current = values[key];

    if(current === undefined)
      values[key] = forced ? [value] : value;
    else if(Array.isArray(current) && (forced || lists.has(key)))
      current.push(value);
    else
      values[key] = [current, value];

    if(forced || Array.isArray(values[key]))
      lists.add(key);
  };

  const startPart = (headers: Part) => {
    part = headers;
    text = [];
    memory = [];
    head = [];
    headBytes = 0;
    size = 0;
    handle = null;
    path = null;

    if(headers.filename === null) {
      fields += 1;

      if(fields > MAX_FIELDS)
        throw tooLarge();
    } else {
      files += 1;

      if(files > limits.maxFiles)
        throw tooLarge();
    }
  };

  const write = async (bytes: Buffer) => {
    if(bytes.length == 0 || part === null)
      return;

    if(part.filename === null) {
      fieldBytes += bytes.length;

      if(fieldBytes > limits.maxFieldBytes)
        throw tooLarge();

      text.push(bytes);
      return;
    }

    size += bytes.length;

    if(headBytes < HEAD_BYTES) {
      const taken = bytes.subarray(0, HEAD_BYTES - headBytes);

      head.push(taken);
      headBytes += taken.length;
    }

    if(handle === null && size <= limits.memoryBytes) {
      memory.push(bytes);
      return;
    }

    if(handle === null) {
      path = await spool.next();
      handle = await open(path, "wx", 0o600);

      for(const held of memory)
        await handle.write(held);

      memory = [];
    }

    await handle.write(bytes);
  };

  const endPart = async () => {
    const finished = part;

    part = null;

    if(finished === null)
      return;

    if(finished.filename === null) {
      add(finished.name, Buffer.concat(text).toString("utf8"));
      text = [];
      return;
    }

    const opened: FileHandle | null = handle;

    handle = null;
    await opened?.close();

    // A browser with no file chosen sends an empty part with no name: that is no file.
    if(finished.filename === "" && size == 0) {
      files -= 1;
      return;
    }

    add(finished.name, new UploadedFile({
      name: finished.filename === "" ? "file" : finished.filename,
      clientType: finished.type,
      size,
      head: Buffer.concat(head),
      memory: path === null ? Buffer.concat(memory, size) : null,
      path,
    }));
    memory = [];
    head = [];
  };

  const consume = async (chunk: Buffer) => {
    let buffer: Buffer = carry.length ? Buffer.concat([carry, chunk]) : chunk;

    carry = Buffer.alloc(0);

    for(;;) {
      if(phase == "done")
        return;

      if(phase == "preamble" || phase == "body") {
        const at = buffer.indexOf(delimiter);

        if(at < 0) {
          // What could be the start of the delimiter is kept; the rest is the part's.
          const keep = Math.min(delimiter.length - 1, buffer.length);

          if(phase == "body")
            await write(buffer.subarray(0, buffer.length - keep));

          carry = Buffer.from(buffer.subarray(buffer.length - keep));
          return;
        }

        if(phase == "body") {
          await write(buffer.subarray(0, at));
          await endPart();
        }

        buffer = buffer.subarray(at + delimiter.length);
        phase = "boundary";
        continue;
      }

      if(phase == "boundary") {
        if(buffer.length < 2) {
          carry = Buffer.from(buffer);
          return;
        }

        if(buffer[0] == 0x2d && buffer[1] == 0x2d) {
          phase = "done";
          return;
        }

        const at = buffer.indexOf("\r\n");

        if(at < 0) {
          if(buffer.length > 128)
            throw malformed();

          carry = Buffer.from(buffer);
          return;
        }

        // Spaces and tabs may follow the boundary (transport padding), nothing else.
        if(!buffer.subarray(0, at).every(byte => byte == 0x20 || byte == 0x09))
          throw malformed();

        buffer = buffer.subarray(at + 2);
        phase = "headers";
        continue;
      }

      const end = buffer.indexOf("\r\n\r\n");

      if(end < 0) {
        if(buffer.length > MAX_HEADER_BYTES)
          throw malformed();

        carry = Buffer.from(buffer);
        return;
      }

      if(end > MAX_HEADER_BYTES)
        throw malformed();

      startPart(partHeaders(buffer.subarray(0, end).toString("utf8")));
      buffer = buffer.subarray(end + 4);
      phase = "body";
    }
  };

  try {
    // The body is read a chunk at a time and each is dealt with — a file written — before the next is asked for, so a fast client can't outrun the disk. The stream isn't destroyed when this
    // stops early, so the answer (413) can still be sent.
    for await (const chunk of incoming.iterator({ destroyOnReturn: false })) {
      const bytes = chunk as Buffer;

      total += bytes.length;

      if(total > limits.maxBytes)
        throw tooLarge();

      await consume(bytes);
    }

    if((phase as Phase) != "done")
      throw malformed();

    return values;
  } catch(error) {
    await (handle as FileHandle | null)?.close().catch(() => {});
    await spool.remove().catch(() => {});

    // The client went away mid-body: there's no one to answer.
    if(error instanceof HttpError)
      throw error;

    if(error instanceof Error && "code" in error && (error.code == "ERR_STREAM_PREMATURE_CLOSE" || error.code == "ECONNRESET" || error.code == "ABORT_ERR"))
      throw new HttpError(400, "Bad Request");

    throw error;
  }
}

// A part's headers (`Content-Disposition: form-data; name="photo"; filename="me.png"`, `Content-Type`), as the part is told by them.
function partHeaders(block: string): Part {
  let disposition: string | null = null;
  let type = "text/plain";

  for(const line of block.split("\r\n")) {
    const colon = line.indexOf(":");

    if(colon < 1)
      throw malformed();

    const name = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if(name == "content-disposition")
      disposition = value;
    else if(name == "content-type")
      type = value.toLowerCase().slice(0, 255);
  }

  if(disposition === null)
    throw malformed();

  const parameters = dispositionParameters(disposition);

  if(parameters.kind != "form-data" || parameters.name === undefined)
    throw malformed();

  return { name: parameters.name, filename: parameters.filename === undefined ? null : fileName(parameters.filename), type };
}

// A Content-Disposition's kind and parameters, each value quoted or plain. A browser doesn't escape a quote in a quoted value with a backslash (it writes %22), so the value ends at the next quote.
function dispositionParameters(header: string): { kind: string; name?: string; filename?: string } {
  const kind = header.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  const found: { kind: string; name?: string; filename?: string } = { kind };
  const pattern = /;\s*([a-z*]+)\s*=\s*(?:"([^"]*)"|([^;\s]*))/gi;
  let extended: string | undefined;

  for(let match = pattern.exec(header); match !== null; match = pattern.exec(header)) {
    const key = match[1]?.toLowerCase();
    const value = match[2] ?? match[3] ?? "";

    if(key == "name")
      found.name ??= value;
    else if(key == "filename")
      found.filename ??= value;
    else if(key == "filename*")
      extended = decodeExtended(value) ?? extended;
  }

  if(extended !== undefined)
    found.filename = extended;

  return found;
}

// RFC 5987's `UTF-8''caf%C3%A9.png`; undefined if it isn't that.
function decodeExtended(value: string): string | undefined {
  const match = /^utf-8'[^']*'(.*)$/i.exec(value);

  if(!match?.[1])
    return undefined;

  try {
    return decodeURIComponent(match[1]);
  } catch {
    return undefined;
  }
}

// A name a client gave a file, made safe to show and to log: no folder (either slash), no control characters, not too long. It is still only the client's say — nothing builds a path from it.
function fileName(given: string): string {
  const base = given.slice(Math.max(given.lastIndexOf("/"), given.lastIndexOf("\\")) + 1);
  const clean = base.replace(/[\u0000-\u001F\u007F]/g, "").trim();

  return clean == "." || clean == ".." ? "" : [...clean].slice(0, MAX_NAME).join("");
}

// Refused with the rest of the body unread, so the connection closes: what's left of it isn't taken for the next request.
function malformed() {
  return new HttpError(400, "Bad Request", { headers: { connection: "close" } });
}

function tooLarge() {
  return new HttpError(413, "Payload Too Large", { headers: { connection: "close" } });
}
