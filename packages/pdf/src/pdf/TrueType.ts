import type { TrueTypeInfo } from "#internal/pdf";

// A TrueType font file read (H41): what a PDF needs of it to set text in it — its glyphs by character, how wide each is, its measures — and the file cut down to the glyphs a
// document uses. TrueType and OpenType with TrueType outlines (.ttf, and a face of a .ttc); OpenType with CFF outlines (.otf from Adobe's, with `OTTO` at its start) isn't read.
export default class TrueType {
  readonly info: TrueTypeInfo;
  readonly bytes: Uint8Array;
  private readonly view: DataView;
  private readonly tables = new Map<string, { offset: number; length: number }>();
  private readonly characters = new Map<number, number>();
  private readonly advances: Uint16Array;
  private readonly longLocations: boolean;

  private constructor(bytes: Uint8Array, face: number) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    const tag = this.tag(0);
    let directory = 0;

    if(tag == "ttcf") {
      const faces = this.view.getUint32(8);

      if(face >= faces)
        throw new Error(`The font collection has ${faces} faces; there's none at ${face}.`);

      directory = this.view.getUint32(12 + face * 4);
    } else if(face != 0)
      throw new Error("A font file that isn't a collection has one face: 0.");

    const kind = this.tag(directory);

    if(kind == "OTTO")
      throw new Error("This font has PostScript (CFF) outlines, which a PDF here can't embed: use a TrueType font (.ttf).");

    if(kind != "\u0000\u0001\u0000\u0000" && kind != "true")
      throw new Error("That isn't a TrueType font file.");

    const count = this.view.getUint16(directory + 4);

    for(let index = 0; index < count; index++) {
      const at = directory + 12 + index * 16;

      this.tables.set(this.tag(at), { offset: this.view.getUint32(at + 8), length: this.view.getUint32(at + 12) });
    }

    for(const required of ["head", "hhea", "hmtx", "maxp", "cmap", "loca", "glyf"])
      if(!this.tables.has(required))
        throw new Error(`This font has no "${required}" table, which embedding it needs.`);

    const head = this.at("head");
    const hhea = this.at("hhea");
    const unitsPerEm = this.view.getUint16(head + 18);
    const scale = (value: number) => Math.round(value * 1000 / unitsPerEm);
    const numberOfMetrics = this.view.getUint16(hhea + 34);
    const glyphs = this.view.getUint16(this.at("maxp") + 4);

    this.longLocations = this.view.getInt16(head + 50) == 1;
    this.advances = new Uint16Array(glyphs);

    const metrics = this.at("hmtx");

    for(let glyph = 0; glyph < glyphs; glyph++)
      this.advances[glyph] = this.view.getUint16(metrics + 4 * Math.min(glyph, numberOfMetrics - 1));

    this.readCharacters();

    const os2 = this.tables.has("OS/2") ? this.at("OS/2") : -1;
    const post = this.tables.has("post") ? this.at("post") : -1;
    const selection = os2 >= 0 ? this.view.getUint16(os2 + 62) : 0;
    const weight = os2 >= 0 ? this.view.getUint16(os2 + 4) : 400;
    const capHeight = os2 >= 0 && this.view.getUint16(os2) >= 2 && this.tables.get("OS/2")!.length >= 90 ? this.view.getInt16(os2 + 88) : this.view.getInt16(hhea + 4);
    const names = this.names();

    this.info = {
      unitsPerEm,
      glyphs,
      postScriptName: (names.get(6) ?? "Font").replace(/[^A-Za-z0-9-]/g, ""),
      family: names.get(1) ?? "Font",
      ascent: scale(this.view.getInt16(hhea + 4)),
      descent: scale(this.view.getInt16(hhea + 6)),
      capHeight: scale(capHeight),
      bbox: [scale(this.view.getInt16(head + 36)), scale(this.view.getInt16(head + 38)), scale(this.view.getInt16(head + 40)), scale(this.view.getInt16(head + 42))],
      italicAngle: post >= 0 ? this.view.getInt32(post + 4) / 65536 : 0,
      bold: weight >= 600 || (selection & 0x20) != 0,
      italic: (selection & 0x01) != 0,
      fixedPitch: post >= 0 && this.view.getUint32(post + 12) != 0,
    };
  }

  // A font from its bytes: `face` is which one of a collection (.ttc).
  static parse(bytes: Uint8Array, face = 0): TrueType {
    return new TrueType(bytes, face);
  }

  // How many faces a file has: 1 for a font, more for a collection.
  static faces(bytes: Uint8Array): number {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    return String.fromCharCode(...bytes.subarray(0, 4)) == "ttcf" ? view.getUint32(8) : 1;
  }

  // The glyph of a character, or 0 (the font's "missing" glyph) if it has none.
  glyphOf(codePoint: number): number {
    return this.characters.get(codePoint) ?? 0;
  }

  has(codePoint: number): boolean {
    return this.characters.has(codePoint);
  }

  // A glyph's width in thousandths of an em.
  width(glyph: number): number {
    return Math.round((this.advances[glyph] ?? this.advances[0] ?? 0) * 1000 / this.info.unitsPerEm);
  }

  // Every character the font has, with its glyph.
  entries(): IterableIterator<[number, number]> {
    return this.characters.entries();
  }

  // The font file with only these glyphs' outlines: the others are empty, so glyph numbers keep their places and a PDF's text needn't be renumbered, and a font of
  // thousands of glyphs is a few kilobytes. Composite glyphs bring the glyphs they're made of. The character map and the layout tables go, which a PDF doesn't read.
  subset(used: Iterable<number>): Buffer {
    const glyf = this.at("glyf");
    const loca = this.at("loca");
    const location = (glyph: number) => this.longLocations ? this.view.getUint32(loca + glyph * 4) : this.view.getUint16(loca + glyph * 2) * 2;
    const wanted = new Set<number>();
    const queue = [0, ...used];

    while(queue.length) {
      const glyph = queue.pop()!;

      if(glyph >= this.info.glyphs || wanted.has(glyph))
        continue;

      wanted.add(glyph);

      const start = location(glyph);
      const end = location(glyph + 1);

      if(end - start >= 10 && this.view.getInt16(glyf + start) < 0) {
        let at = glyf + start + 10;
        let more = true;

        while(more) {
          const flags = this.view.getUint16(at);
          const component = this.view.getUint16(at + 2);

          queue.push(component);

          more = (flags & 0x20) != 0;
          at += 4 + (flags & 1 ? 4 : 2) + (flags & 0x08 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
        }
      }
    }

    const pieces: Buffer[] = [];
    const offsets = new Uint32Array(this.info.glyphs + 1);
    let size = 0;

    for(let glyph = 0; glyph < this.info.glyphs; glyph++) {
      offsets[glyph] = size;

      if(wanted.has(glyph)) {
        const outline = Buffer.from(this.bytes.subarray(glyf + location(glyph), glyf + location(glyph + 1)));
        const padded = Buffer.concat([outline, Buffer.alloc((4 - outline.length % 4) % 4)]);

        pieces.push(padded);
        size += padded.length;
      }
    }

    offsets[this.info.glyphs] = size;

    const locations = Buffer.alloc((this.info.glyphs + 1) * 4);

    offsets.forEach((offset, index) => locations.writeUInt32BE(offset, index * 4));

    const head = Buffer.from(this.bytes.subarray(this.at("head"), this.at("head") + this.tables.get("head")!.length));

    head.writeUInt32BE(0, 8);
    head.writeInt16BE(1, 50);

    const keep = (name: string) => Buffer.from(this.bytes.subarray(this.at(name), this.at(name) + this.tables.get(name)!.length));
    const tables: [string, Buffer][] = [["head", head], ["hhea", keep("hhea")], ["maxp", keep("maxp")], ["hmtx", keep("hmtx")], ["loca", locations], ["glyf", Buffer.concat(pieces)]];

    for(const optional of ["cvt ", "fpgm", "prep", "OS/2"])
      if(this.tables.has(optional))
        tables.push([optional, keep(optional)]);

    tables.sort(([a], [b]) => a < b ? -1 : 1);

    const directory = 12 + tables.length * 16;
    const header = Buffer.alloc(directory);
    let offset = directory;
    const bodies: Buffer[] = [];
    let entrySelector = 0;

    while(1 << (entrySelector + 1) <= tables.length)
      entrySelector++;

    header.writeUInt32BE(0x00010000, 0);
    header.writeUInt16BE(tables.length, 4);
    header.writeUInt16BE((1 << entrySelector) * 16, 6);
    header.writeUInt16BE(entrySelector, 8);
    header.writeUInt16BE(tables.length * 16 - (1 << entrySelector) * 16, 10);

    tables.forEach(([name, body], index) => {
      const padded = Buffer.concat([body, Buffer.alloc((4 - body.length % 4) % 4)]);
      const at = 12 + index * 16;

      header.write(name, at, 4, "latin1");
      header.writeUInt32BE(this.checksum(padded), at + 4);
      header.writeUInt32BE(offset, at + 8);
      header.writeUInt32BE(body.length, at + 12);
      bodies.push(padded);
      offset += padded.length;
    });

    const file = Buffer.concat([header, ...bodies]);
    const whole = this.checksum(Buffer.concat([file, Buffer.alloc((4 - file.length % 4) % 4)]));
    const headAt = 12 + tables.findIndex(([name]) => name == "head") * 16;

    file.writeUInt32BE((0xb1b0afba - whole) >>> 0, header.readUInt32BE(headAt + 8) + 8);

    return file;
  }

  private checksum(buffer: Buffer): number {
    let sum = 0;

    for(let at = 0; at + 4 <= buffer.length; at += 4)
      sum = (sum + buffer.readUInt32BE(at)) >>> 0;

    return sum;
  }

  private at(table: string): number {
    return this.tables.get(table)!.offset;
  }

  private tag(at: number): string {
    return String.fromCharCode(this.view.getUint8(at), this.view.getUint8(at + 1), this.view.getUint8(at + 2), this.view.getUint8(at + 3));
  }

  // The character map: the best of what the font has — full Unicode (format 12), else the basic plane's (format 4).
  private readCharacters() {
    const cmap = this.at("cmap");
    const count = this.view.getUint16(cmap + 2);
    let best: { offset: number; rank: number; format: number } | null = null;

    for(let index = 0; index < count; index++) {
      const platform = this.view.getUint16(cmap + 4 + index * 8);
      const encoding = this.view.getUint16(cmap + 6 + index * 8);
      const offset = cmap + this.view.getUint32(cmap + 8 + index * 8);
      const format = this.view.getUint16(offset);
      const unicode = (platform == 3 && (encoding == 1 || encoding == 10)) || platform == 0;
      const rank = !unicode || (format != 4 && format != 12) ? 0 : format == 12 ? 2 : 1;

      if(rank > (best?.rank ?? 0))
        best = { offset, rank, format };
    }

    if(!best)
      throw new Error("This font has no Unicode character map, which setting text in it needs.");

    const { offset, format } = best;

    if(format == 12) {
      const groups = this.view.getUint32(offset + 12);

      for(let group = 0; group < groups; group++) {
        const at = offset + 16 + group * 12;
        const first = this.view.getUint32(at);
        const last = this.view.getUint32(at + 4);
        const glyph = this.view.getUint32(at + 8);

        for(let code = first; code <= last && code - first < 70_000; code++)
          this.characters.set(code, glyph + code - first);
      }

      return;
    }

    const segments = this.view.getUint16(offset + 6) / 2;
    const ends = offset + 14;
    const starts = ends + segments * 2 + 2;
    const deltas = starts + segments * 2;
    const ranges = deltas + segments * 2;

    for(let segment = 0; segment < segments; segment++) {
      const end = this.view.getUint16(ends + segment * 2);
      const start = this.view.getUint16(starts + segment * 2);
      const delta = this.view.getInt16(deltas + segment * 2);
      const range = this.view.getUint16(ranges + segment * 2);

      for(let code = start; code <= end && code != 0xffff; code++) {
        let glyph: number;

        if(range == 0)
          glyph = (code + delta) & 0xffff;
        else {
          const at = ranges + segment * 2 + range + (code - start) * 2;

          glyph = at + 2 <= this.bytes.length ? this.view.getUint16(at) : 0;

          if(glyph)
            glyph = (glyph + delta) & 0xffff;
        }

        if(glyph)
          this.characters.set(code, glyph);
      }
    }
  }

  // The font's names, by name id: the PostScript name (6), the family (1).
  private names(): Map<number, string> {
    const found = new Map<number, string>();

    if(!this.tables.has("name"))
      return found;

    const name = this.at("name");
    const count = this.view.getUint16(name + 2);
    const strings = name + this.view.getUint16(name + 4);

    for(let index = 0; index < count; index++) {
      const at = name + 6 + index * 12;
      const platform = this.view.getUint16(at);
      const id = this.view.getUint16(at + 6);
      const length = this.view.getUint16(at + 8);
      const start = strings + this.view.getUint16(at + 10);
      const raw = Buffer.from(this.bytes.subarray(start, start + length));

      if(platform == 3 || platform == 0)
        found.set(id, Buffer.from(raw).swap16().toString("utf16le"));
      else if(platform == 1 && !found.has(id))
        found.set(id, raw.toString("latin1"));
    }

    return found;
  }
}
