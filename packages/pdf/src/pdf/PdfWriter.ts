import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";

// A PDF file written object by object (ISO 32000, the parts a document needs): objects numbered as they're added or reserved, streams deflated, then the cross-reference
// table and the trailer that tell a viewer where everything is.
export default class PdfWriter {
  private readonly objects: (Buffer | null)[] = [null];

  // A number for an object to be written later, so others can point to it.
  reserve(): number {
    this.objects.push(Buffer.alloc(0));

    return this.objects.length - 1;
  }

  // Writes an object under a number reserved.
  set(id: number, body: string | Buffer): void {
    this.objects[id] = Buffer.isBuffer(body) ? body : Buffer.from(body, "latin1");
  }

  add(body: string | Buffer): number {
    const id = this.reserve();

    this.set(id, body);

    return id;
  }

  // A stream: its dictionary's entries (the Length and, when deflating, the Filter are added), and its bytes. `compress: false` is for data already in a filter its entries name.
  stream(entries: string, data: Uint8Array, compress = true): number {
    return this.add(this.streamBody(entries, data, compress));
  }

  streamBody(entries: string, data: Uint8Array, compress = true): Buffer {
    const body = compress ? deflateSync(data) : Buffer.from(data);

    return Buffer.concat([
      Buffer.from(`<< ${entries}${compress ? " /Filter /FlateDecode" : ""} /Length ${body.length} >>\nstream\n`, "latin1"),
      body,
      Buffer.from("\nendstream", "latin1"),
    ]);
  }

  // The file: header, each object, the cross-reference table, the trailer.
  toBuffer(root: number, info: number | null): Buffer {
    const parts: Buffer[] = [Buffer.from("%PDF-1.7\n%âãÏÓ\n", "latin1")];
    const offsets: number[] = [0];
    let length = parts[0]!.length;

    for(let id = 1; id < this.objects.length; id++) {
      const body = this.objects[id] ?? Buffer.alloc(0);
      const object = Buffer.concat([Buffer.from(`${id} 0 obj\n`, "latin1"), body, Buffer.from("\nendobj\n", "latin1")]);

      offsets.push(length);
      parts.push(object);
      length += object.length;
    }

    const size = this.objects.length;
    const table = `xref\n0 ${size}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
    const identifier = createHash("md5").update(Buffer.concat(parts)).digest("hex").toUpperCase();

    parts.push(Buffer.from(`${table}trailer\n<< /Size ${size} /Root ${root} 0 R${info ? ` /Info ${info} 0 R` : ""} /ID [<${identifier}> <${identifier}>] >>\nstartxref\n${length}\n%%EOF\n`, "latin1"));

    return Buffer.concat(parts);
  }
}
