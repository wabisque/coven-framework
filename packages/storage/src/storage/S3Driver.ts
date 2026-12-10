import { createHash } from "node:crypto";
import type { DiskConfig, FileContents, Filesystem } from "#storage";
import StorageError from "#storage/StorageError";
import { decodeKey, encode, encodePath, escapeXml, queryString, sha256, signed, tag, tags, unescapeXml } from "#internal/s3";
import { safePath } from "#internal/storage";

const MEBIBYTE = 1024 * 1024;

interface Answer {
  status: number;
  headers: Headers;
  body: Buffer;
}

interface Options {
  query?: readonly (readonly [string, string])[];
  headers?: Readonly<Record<string, string>>;
  body?: Buffer;
  // Statuses that are an answer, not a failure (a 404 to a question whether there's a file).
  allow?: readonly number[];
  // What was being done, for the message if it fails: "read notes/a.txt".
  doing: string;
  // The file it was about, for the message of a 404.
  path?: string;
}

// A disk in an S3 bucket (H74): AWS S3, or anything that speaks it (MinIO, Cloudflare R2, DigitalOcean Spaces, Backblaze B2) with an `endpoint`. Requests are signed with AWS Signature
// Version 4 and sent with `fetch`, so it needs no package. A file is a key (the path, under the disk's `root`, if it has one); there are no folders, so `files()` lists keys by their prefix.
//
// An upload that's a stream is sent as it's read — one request if it ends within a part (`partSize`, 8 MiB), otherwise a multipart upload, a part at a time, so at most two parts are held,
// and one that fails is aborted (S3 bills for the parts of one left half done). `get()` reads a file whole, as every disk does. Requests that fail on the network, or with a 5xx, are tried
// again (`retries`, 2), since each is sent from bytes already held. The secret key is held where it isn't shown by a log of the driver or in an error.
export default class S3Driver implements Filesystem {
  readonly bucket: string;
  readonly #key: string;
  readonly #secret: string;
  readonly #token: string | undefined;
  private readonly region: string;
  private readonly base: URL;
  private readonly pathStyle: boolean;
  private readonly prefix: string;
  private readonly partSize: number;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly retryDelay: number;

  constructor(settings: DiskConfig, name = "s3") {
    const at = `The filesystems configuration's disks.${name}`;
    const text = (setting: string, what: string): string => {
      const value = (settings as Record<string, unknown>)[setting];

      if(typeof value != "string" || value === "")
        throw new StorageError("invalid", `${at}.${setting} must be ${what}.`);

      return value;
    };
    const number = (setting: string, fallback: number, least: number): number => {
      const value = (settings as Record<string, unknown>)[setting] ?? fallback;

      if(typeof value != "number" || !Number.isFinite(value) || value < least)
        throw new StorageError("invalid", `${at}.${setting} must be a number, at least ${least}.`);

      return value;
    };

    this.bucket = text("bucket", "the bucket's name");
    this.region = text("region", "the bucket's region (\"us-east-1\"; \"auto\" for Cloudflare R2)");
    this.#key = text("key", "the access key id");
    this.#secret = text("secret", "the secret access key");

    const token = (settings as Record<string, unknown>).token;

    if(token !== undefined && token !== null && token !== "" && typeof token != "string")
      throw new StorageError("invalid", `${at}.token must be the session token, if there is one.`);

    this.#token = typeof token == "string" && token !== "" ? token : undefined;

    const endpoint = (settings as Record<string, unknown>).endpoint;

    if(endpoint !== undefined && endpoint !== null && endpoint !== "") {
      try {
        this.base = new URL(String(endpoint));
      } catch {
        throw new StorageError("invalid", `${at}.endpoint must be a URL (https://minio.example.com).`);
      }

      if(this.base.protocol != "https:" && this.base.protocol != "http:")
        throw new StorageError("invalid", `${at}.endpoint must be an http or https URL.`);
    } else
      this.base = new URL(`https://s3.${this.region}.amazonaws.com`);

    const style = (settings as Record<string, unknown>).usePathStyleEndpoint;

    // The bucket in the address (`bucket.s3.us-east-1.amazonaws.com`) is AWS's own way; a bucket named with dots can't have it (the certificate wouldn't match), and a service of another kind
    // (an `endpoint`) wants the bucket in the path.
    this.pathStyle = typeof style == "boolean" ? style : (endpoint !== undefined && endpoint !== null && endpoint !== "") || this.bucket.includes(".");

    const root = (settings as Record<string, unknown>).root;

    this.prefix = typeof root == "string" && root !== "" ? `${safePath(root, "root")}/` : "";
    this.partSize = number("partSize", 8 * MEBIBYTE, 5 * MEBIBYTE);
    this.timeout = number("timeout", 60_000, 1);
    this.retries = number("retries", 2, 0);
    this.retryDelay = number("retryDelay", 200, 0);
  }

  async put(path: string, contents: FileContents): Promise<void> {
    const key = this.keyOf(path);
    const parts = this.chunks(contents);
    const first = await parts.next();
    const second = first.done ? first : await parts.next();

    if(first.done || second.done) {
      await this.request("PUT", key, { body: first.done ? Buffer.alloc(0) : first.value, doing: `keep ${path}` });

      return;
    }

    await this.multipart(path, key, first.value, second.value, parts);
  }

  async get(path: string): Promise<Buffer> {
    return (await this.request("GET", this.keyOf(path), { doing: `read ${path}`, path })).body;
  }

  async exists(path: string): Promise<boolean> {
    return (await this.request("HEAD", this.keyOf(path), { allow: [404], doing: `look for ${path}` })).status != 404;
  }

  // Whether there was one: S3 answers a delete the same either way, so it's asked first (a file made in between is a race that's lost).
  async delete(path: string): Promise<boolean> {
    const key = this.keyOf(path);
    const there = (await this.request("HEAD", key, { allow: [404], doing: `look for ${path}` })).status != 404;

    if(there)
      await this.request("DELETE", key, { allow: [404], doing: `delete ${path}` });

    return there;
  }

  async copy(from: string, to: string): Promise<void> {
    if(from == to) {
      // S3 refuses a copy onto itself that changes nothing.
      await this.size(from);

      return;
    }

    const answer = await this.request("PUT", this.keyOf(to), { headers: { "x-amz-copy-source": `/${encode(this.bucket)}/${encodePath(this.keyOf(from))}` }, doing: `copy ${from} to ${to}`, path: from });

    // A copy S3 began and couldn't finish says so in a 200's body.
    if(tag(answer.body.toString("utf8"), "Error") !== null)
      throw this.failure(answer, `copy ${from} to ${to}`, from);
  }

  async move(from: string, to: string): Promise<void> {
    await this.copy(from, to);

    if(from != to)
      await this.request("DELETE", this.keyOf(from), { allow: [404], doing: `remove ${from}` });
  }

  async size(path: string): Promise<number> {
    return Number((await this.request("HEAD", this.keyOf(path), { doing: `measure ${path}`, path })).headers.get("content-length") ?? 0);
  }

  async lastModified(path: string): Promise<Date> {
    const header = (await this.request("HEAD", this.keyOf(path), { doing: `date ${path}`, path })).headers.get("last-modified");
    const date = header ? new Date(header) : new Date(Number.NaN);

    if(Number.isNaN(date.getTime()))
      throw new StorageError("failed", `S3 didn't say when ${path} was changed.`);

    return date;
  }

  async files(directory: string, recursive: boolean): Promise<string[]> {
    const prefix = `${this.prefix}${directory == "" ? "" : `${directory}/`}`;

    return (await this.list(prefix, recursive, `list ${directory == "" ? "the disk" : directory}`)).map(key => key.slice(this.prefix.length)).sort();
  }

  async deleteDirectory(directory: string): Promise<void> {
    const keys = await this.list(`${this.prefix}${directory}/`, true, `list ${directory}`, true);

    // At most a thousand a request.
    for(let at = 0; at < keys.length; at += 1000) {
      const body = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><Delete><Quiet>true</Quiet>${keys.slice(at, at + 1000).map(key => `<Object><Key>${escapeXml(key)}</Key></Object>`).join("")}</Delete>`, "utf8");
      const answer = await this.request("POST", null, {
        query: [["delete", ""]],
        headers: { "content-type": "application/xml", "content-md5": createHash("md5").update(body).digest("base64") },
        body,
        doing: `delete ${directory}`
      });
      const refused = tags(answer.body.toString("utf8"), "Error")[0];

      // A 200 says which keys it couldn't remove.
      if(refused !== undefined)
        throw new StorageError("failed", `S3 couldn't delete ${directory}: ${this.said(tag(refused, "Code"), tag(refused, "Message"))}.`);
    }
  }

  // Every key under a prefix, following S3's pages; with `recursive` false, only those with no slash after it. A key that ends in a slash is a folder somebody made in a console, not a file: left
  // out, unless `folders` (deleting a folder takes those with it).
  private async list(prefix: string, recursive: boolean, doing: string, folders = false): Promise<string[]> {
    const found: string[] = [];
    let token: string | null = null;

    do {
      const query: [string, string][] = [["list-type", "2"], ["encoding-type", "url"], ["prefix", prefix]];

      if(!recursive)
        query.push(["delimiter", "/"]);

      if(token !== null)
        query.push(["continuation-token", token]);

      const xml = (await this.request("GET", null, { query, doing })).body.toString("utf8");

      for(const entry of tags(xml, "Contents")) {
        const key = decodeKey(unescapeXml(tag(entry, "Key") ?? ""));

        if(key !== "" && (folders || !key.endsWith("/")) && key.startsWith(prefix))
          found.push(key);
      }

      token = tag(xml, "IsTruncated") == "true" ? unescapeXml(tag(xml, "NextContinuationToken") ?? "") || null : null;
    } while(token !== null);

    return found;
  }

  // The contents as parts: each `partSize` bytes but the last, which may be less (an empty file is one empty part). A stream is read as it comes, so what's held is a part and what's been read since.
  private async *chunks(contents: FileContents): AsyncGenerator<Buffer, void, undefined> {
    const size = this.partSize;
    const bytes = typeof contents == "string" ? Buffer.from(contents, "utf8") : contents instanceof Uint8Array ? Buffer.from(contents.buffer, contents.byteOffset, contents.byteLength) : null;

    if(bytes) {
      if(bytes.length == 0)
        yield bytes;

      for(let at = 0; at < bytes.length; at += size)
        yield bytes.subarray(at, at + size);

      return;
    }

    let pending: Buffer = Buffer.alloc(0);
    let yielded = false;

    for await (const chunk of contents as AsyncIterable<Uint8Array | string>) {
      pending = Buffer.concat([pending, typeof chunk == "string" ? Buffer.from(chunk, "utf8") : Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength)]);

      while(pending.length >= size) {
        yield pending.subarray(0, size);
        yielded = true;
        pending = pending.subarray(size);
      }
    }

    if(pending.length > 0 || !yielded)
      yield pending;
  }

  // A file in parts: begun, each part sent, put together; and if anything fails, abandoned, so S3 isn't left keeping (and charging for) the parts.
  private async multipart(path: string, key: string, first: Buffer, second: Buffer, rest: AsyncGenerator<Buffer, void, undefined>): Promise<void> {
    const begun = await this.request("POST", key, { query: [["uploads", ""]], doing: `begin keeping ${path}` });
    const id = unescapeXml(tag(begun.body.toString("utf8"), "UploadId") ?? "");

    if(id === "")
      throw new StorageError("failed", `S3 didn't give an upload to keep ${path} in.`);

    const etags: string[] = [];

    try {
      const send = async (data: Buffer) => {
        const answer = await this.request("PUT", key, { query: [["partNumber", String(etags.length + 1)], ["uploadId", id]], body: data, doing: `keep part ${etags.length + 1} of ${path}` });
        const etag = answer.headers.get("etag");

        if(!etag)
          throw new StorageError("failed", `S3 didn't acknowledge part ${etags.length + 1} of ${path}.`);

        etags.push(etag);
      };

      await send(first);
      await send(second);

      for await (const part of rest)
        await send(part);

      const body = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><CompleteMultipartUpload>${etags.map((etag, index) => `<Part><PartNumber>${index + 1}</PartNumber><ETag>${escapeXml(etag)}</ETag></Part>`).join("")}</CompleteMultipartUpload>`, "utf8");
      const done = await this.request("POST", key, { query: [["uploadId", id]], headers: { "content-type": "application/xml" }, body, doing: `finish keeping ${path}` });

      // Putting them together can fail after S3 said 200.
      if(tag(done.body.toString("utf8"), "Error") !== null)
        throw this.failure(done, `finish keeping ${path}`);
    } catch(error) {
      await this.request("DELETE", key, { query: [["uploadId", id]], allow: [404], doing: `abandon keeping ${path}` }).catch(() => undefined);

      throw error;
    }
  }

  private keyOf(path: string): string {
    return `${this.prefix}${path}`;
  }

  // One request, signed, tried again on a network failure or a 5xx; the answer, or a StorageError.
  private async request(method: string, key: string | null, options: Options): Promise<Answer> {
    const body = options.body ?? Buffer.alloc(0);
    const query = queryString(options.query ?? []);
    const bucketPath = this.pathStyle ? `/${encode(this.bucket)}` : "";
    const path = key === null ? bucketPath || "/" : `${bucketPath}/${encodePath(key)}`;
    const origin = this.pathStyle ? this.base : new URL(`${this.base.protocol}//${this.bucket}.${this.base.host}`);
    const url = `${origin.protocol}//${origin.host}${this.base.pathname.replace(/\/+$/, "")}${path}${query ? `?${query}` : ""}`;
    const payloadHash = sha256(body);
    let attempt = 0;

    for(;;) {
      const headers = signed({
        method,
        host: origin.host,
        path: `${this.base.pathname.replace(/\/+$/, "")}${path}`,
        query,
        headers: options.headers ?? {},
        payloadHash,
        region: this.region,
        key: this.#key,
        secret: this.#secret,
        ...(this.#token === undefined ? {} : { token: this.#token }),
        date: new Date()
      });
      let answer: Answer;

      try {
        const response = await fetch(url, { method, headers, ...(method == "GET" || method == "HEAD" ? {} : { body }), redirect: "manual", signal: AbortSignal.timeout(this.timeout) });

        answer = { status: response.status, headers: response.headers, body: Buffer.from(await response.arrayBuffer()) };
      } catch(error) {
        if(attempt < this.retries) {
          await this.wait(attempt++);

          continue;
        }

        const timedOut = error instanceof Error && (error.name == "TimeoutError" || error.name == "AbortError");
        const cause = (error as { cause?: { code?: string } }).cause?.code;

        throw new StorageError("failed", timedOut ? `S3 didn't answer within ${this.timeout} ms (to ${options.doing}).` : `S3 couldn't be reached to ${options.doing}${cause ? ` (${cause})` : ""}.`);
      }

      if(answer.status >= 500 && attempt < this.retries) {
        await this.wait(attempt++);

        continue;
      }

      if(answer.status >= 200 && answer.status < 300 || options.allow?.includes(answer.status))
        return answer;

      throw this.failure(answer, options.doing, options.path);
    }
  }

  private wait(attempt: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, this.retryDelay * 2 ** attempt));
  }

  private said(code: string | null, message: string | null): string {
    return `${code ?? "an error"}${message ? ` (${unescapeXml(message)})` : ""}`;
  }

  // What S3 said was wrong, as a StorageError: a missing file is `not_found`, and nothing else is (a bucket that isn't there, or a refusal, isn't the file's fault).
  private failure(answer: Answer, doing: string, path?: string): StorageError {
    const xml = answer.body.toString("utf8");
    const code = tag(xml, "Code");

    if(answer.status == 404 && path !== undefined && (code === null || code == "NoSuchKey" || code == "NotFound"))
      return new StorageError("not_found", `There's no file at ${path}.`);

    if(answer.status >= 300 && answer.status < 400)
      return new StorageError("failed", `S3 sent the request somewhere else to ${doing}: the bucket is in another region, or the endpoint is wrong (${this.region}, ${this.bucket}).`);

    return new StorageError("failed", `S3 couldn't ${doing}: ${answer.status} ${this.said(code, tag(xml, "Message"))}.`);
  }
}
