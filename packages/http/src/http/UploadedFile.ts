import { randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { deflateSync } from "node:zlib";
import type { UploadedFileLike } from "@coven-js/validation/internal/files";
import { UPLOADED_FILE } from "@coven-js/validation/internal/files";
import type { FileDisk, UploadedFileSource } from "#http";
import { currentRequest, FILE_DISKS } from "#internal/http";
import { crc32, sniff } from "#internal/sniff";

// A file a client uploaded (H67), as Laravel's UploadedFile: `request.file("photo")`. What it is — its kind, its extension, a picture's size — was worked out from its own bytes when the
// request was read, so the file rules (`image`, `mimes:pdf`, `max:2048`) judge the file and not the client's say about it. `name` is only what the client called it: show it, never build a path
// from it. A small file is held in memory; a large one is in a temporary file of the request's, which is deleted when the request has been answered, so store it (`store()`, or through `Storage`)
// in the action that gets it.
export default class UploadedFile implements UploadedFileLike {
  readonly [UPLOADED_FILE]: true = true;
  // The name the client gave it, without any folder: for showing, not for paths.
  readonly name: string;
  // Its size in bytes.
  readonly size: number;
  // The `Content-Type` the client gave it: a claim, not a fact.
  readonly clientType: string;
  // Its kind by its contents (`image/png`); `application/octet-stream` when they say nothing.
  readonly type: string;
  // A picture's width and height in pixels (PNG, JPEG, GIF, WebP, BMP), otherwise null.
  readonly width: number | null;
  readonly height: number | null;
  private readonly detected: string;
  private readonly memory: Buffer | null;
  private readonly location: string | null;

  constructor(source: UploadedFileSource) {
    const clientExtension = extensionOf(source.name);
    const found = sniff(source.head, clientExtension);

    this.name = source.name;
    this.size = source.size;
    this.clientType = source.clientType;
    this.type = found.type;
    this.width = found.width;
    this.height = found.height;
    this.detected = found.extension;
    this.memory = source.memory;
    this.location = source.path;
  }

  // A file made in code, for a test: `UploadedFile.fake("photo.png", bytes)`; text is its bytes in UTF-8, a number that many zero bytes.
  static fake(name: string, contents: Uint8Array | string | number = "", options: { type?: string } = {}): UploadedFile {
    const memory = typeof contents == "number" ? Buffer.alloc(contents) : typeof contents == "string" ? Buffer.from(contents, "utf8") : Buffer.from(contents);

    return new UploadedFile({ name, clientType: options.type ?? "application/octet-stream", size: memory.length, head: memory.subarray(0, 65_536), memory, path: null });
  }

  // A real (grey, empty) PNG of that many pixels, for a test of `image` and `dimensions`.
  static fakeImage(name: string, width: number, height: number): UploadedFile {
    const chunk = (kind: string, data: Buffer) => {
      const body = Buffer.concat([Buffer.from(kind, "latin1"), data]);
      const length = Buffer.alloc(4);
      const checksum = Buffer.alloc(4);

      length.writeUInt32BE(data.length);
      checksum.writeUInt32BE(crc32(body));

      return Buffer.concat([length, body, checksum]);
    };
    const header = Buffer.alloc(13);

    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header.writeUInt8(8, 8);

    const rows = Buffer.alloc(height * (width + 1));
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);

    return UploadedFile.fake(name, png, { type: "image/png" });
  }

  // Its extension by its contents (`png`), without the dot: "" when they say nothing. This, not the name's, is what a stored file should be given.
  extension(): string {
    return this.detected;
  }

  // The extension of the name the client gave it, lower case, without the dot.
  clientExtension(): string {
    return extensionOf(this.name);
  }

  // Whether it arrived whole: a file that didn't never gets this far, so always.
  isValid(): boolean {
    return true;
  }

  // Where it is on disk while the request is being answered, or null if it's held in memory.
  path(): string | null {
    return this.location;
  }

  // Its bytes.
  async bytes(): Promise<Uint8Array> {
    if(this.memory)
      return this.memory;

    if(this.location === null)
      return new Uint8Array();

    return readFile(this.location);
  }

  // Its bytes as a stream, for a large file.
  stream(): Readable {
    if(this.memory)
      return Readable.from([this.memory]);

    return this.location === null ? Readable.from([]) : createReadStream(this.location);
  }

  // A name to store it under that nothing about the client's file is in: 40 random hex digits and the extension its contents say (`3f9a….png`).
  hashName(): string {
    const name = randomBytes(20).toString("hex");

    return this.detected ? `${name}.${this.detected}` : name;
  }

  // Keeps it in a folder of a disk under a name made for it (`hashName()`): the path it was kept at, `avatars/3f9a….png`. The disk is the default one unless `{ disk }` says.
  async store(directory: string, options: { disk?: string } = {}): Promise<string> {
    return UploadedFile.disk(options.disk).putFile(directory, this);
  }

  // Keeps it under a name of your own choosing (a name, with no folder in it).
  async storeAs(directory: string, name: string, options: { disk?: string } = {}): Promise<string> {
    return UploadedFile.disk(options.disk).putFileAs(directory, this, name);
  }

  toJSON(): { name: string; size: number; type: string } {
    return { name: this.name, size: this.size, type: this.type };
  }

  // The disk `store()` keeps it on: the storage package's (StorageServiceProvider), found through the request being answered.
  private static disk(name: string | undefined): FileDisk {
    const scope = currentRequest()?.scope;

    if(scope === undefined || !scope.has(FILE_DISKS))
      throw new Error("There's nowhere to store files: register StorageServiceProvider (@coven-js/storage), and store while a request is being answered — or use Storage.putFile() directly.");

    return scope.make(FILE_DISKS)(name);
  }
}

// A file name's extension, lower case without the dot; "" for none (`.htaccess` has none).
function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");

  return dot <= 0 ? "" : name.slice(dot + 1).toLowerCase();
}

declare module "@coven-js/validation" {
  // What a rule that wants a file (`file`, `image`, `mimes:pdf`) gives in validated data.
  interface ValidatedTypes {
    file: UploadedFile;
  }
}
