import { deflateRawSync } from "node:zlib";
import type { ZipEntry } from "#spreadsheets";
import { crc32, dosTime } from "#internal/spreadsheets";

// A ZIP archive made from files in memory (PKWARE's APPNOTE, the parts a document package needs): each file deflated, its name UTF-8, no ZIP64 —
// so up to 65,535 files and 4 GB, which an Excel file never reaches. What an .xlsx is, with XML for its files.
export default class Zip {
  static build(entries: readonly ZipEntry[], modified: Date = new Date()): Buffer {
    const stamp = dosTime(modified);
    const parts: Buffer[] = [];
    const central: Buffer[] = [];
    let offset = 0;

    for(const entry of entries) {
      const name = Buffer.from(entry.name, "utf8");
      const data = Buffer.from(entry.data);
      const deflated = data.length ? deflateRawSync(data) : data;
      // A file that doesn't shrink is stored.
      const stored = deflated.length >= data.length;
      const body = stored ? data : deflated;
      const checksum = crc32(data);
      const local = Buffer.alloc(30);

      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(20, 4);
      local.writeUInt16LE(0x0800, 6);
      local.writeUInt16LE(stored ? 0 : 8, 8);
      local.writeUInt16LE(stamp.time, 10);
      local.writeUInt16LE(stamp.date, 12);
      local.writeUInt32LE(checksum, 14);
      local.writeUInt32LE(body.length, 18);
      local.writeUInt32LE(data.length, 22);
      local.writeUInt16LE(name.length, 26);
      local.writeUInt16LE(0, 28);

      const header = Buffer.alloc(46);

      header.writeUInt32LE(0x02014b50, 0);
      header.writeUInt16LE(20, 4);
      header.writeUInt16LE(20, 6);
      header.writeUInt16LE(0x0800, 8);
      header.writeUInt16LE(stored ? 0 : 8, 10);
      header.writeUInt16LE(stamp.time, 12);
      header.writeUInt16LE(stamp.date, 14);
      header.writeUInt32LE(checksum, 16);
      header.writeUInt32LE(body.length, 20);
      header.writeUInt32LE(data.length, 24);
      header.writeUInt16LE(name.length, 28);
      header.writeUInt32LE(offset, 42);
      central.push(header, name);
      parts.push(local, name, body);
      offset += 30 + name.length + body.length;
    }

    const directory = Buffer.concat(central);
    const end = Buffer.alloc(22);

    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(directory.length, 12);
    end.writeUInt32LE(offset, 16);

    return Buffer.concat([...parts, directory, end]);
  }
}
