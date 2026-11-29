import { inflateSync } from "node:zlib";
import type { ImageData } from "#internal/pdf";

// A picture read for a PDF (H41): a JPEG goes in as it is (PDF reads JPEG itself); a PNG is unpacked into its pixels — grey, colour, palette, with or without transparency, 1 to 16 bits —
// and the transparency becomes a soft mask. PNGs saved interlaced (Adam7) are refused: save it without.
export default class ImageFile {
  // The image in `bytes`, numbered `id` for the page resources to name.
  static read(bytes: Uint8Array, id: number): ImageData {
    const buffer = Buffer.from(bytes);

    if(buffer.length > 3 && buffer[0] == 0xff && buffer[1] == 0xd8)
      return ImageFile.jpeg(buffer, id);

    if(buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
      return ImageFile.png(buffer, id);

    throw new Error("That image isn't a JPEG or a PNG, the two kinds a PDF takes here.");
  }

  private static jpeg(buffer: Buffer, id: number): ImageData {
    let at = 2;
    let adobe = false;

    while(at + 4 < buffer.length) {
      if(buffer[at] != 0xff) {
        at++;

        continue;
      }

      const marker = buffer[at + 1]!;

      if(marker == 0xff) {
        at++;

        continue;
      }

      if(marker == 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker == 0x01) {
        at += 2;

        continue;
      }

      const length = buffer.readUInt16BE(at + 2);

      if(marker == 0xee && buffer.subarray(at + 4, at + 9).toString("latin1") == "Adobe")
        adobe = true;

      if((marker >= 0xc0 && marker <= 0xcf) && marker != 0xc4 && marker != 0xc8 && marker != 0xcc) {
        const precision = buffer[at + 4]!;
        const height = buffer.readUInt16BE(at + 5);
        const width = buffer.readUInt16BE(at + 7);
        const components = buffer[at + 9]!;
        const space = components == 1 ? "/DeviceGray" : components == 3 ? "/DeviceRGB" : components == 4 ? "/DeviceCMYK" : null;

        if(!space || precision != 8)
          throw new Error(`This JPEG has ${components} components at ${precision} bits, which isn't one a PDF here takes: 8 bits of grey, colour or CMYK.`);

        return {
          id, width, height, compress: false, data: buffer,
          entries: `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace ${space} /BitsPerComponent 8 /Filter /DCTDecode${components == 4 && adobe ? " /Decode [1 0 1 0 1 0 1 0]" : ""}`,
        };
      }

      at += 2 + length;
    }

    throw new Error("That JPEG has no frame header: it isn't a picture a PDF can take.");
  }

  private static png(buffer: Buffer, id: number): ImageData {
    let at = 8;
    let header: { width: number; height: number; depth: number; type: number; interlace: number } | null = null;
    let palette: Buffer = Buffer.alloc(0);
    let transparency: Buffer = Buffer.alloc(0);
    const data: Buffer[] = [];

    while(at + 8 <= buffer.length) {
      const length = buffer.readUInt32BE(at);
      const kind = buffer.subarray(at + 4, at + 8).toString("latin1");
      const body = buffer.subarray(at + 8, at + 8 + length);

      if(kind == "IHDR")
        header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8]!, type: body[9]!, interlace: body[12]! };
      else if(kind == "PLTE")
        palette = body;
      else if(kind == "tRNS")
        transparency = body;
      else if(kind == "IDAT")
        data.push(body);
      else if(kind == "IEND")
        break;

      at += 12 + length;
    }

    if(!header || !data.length)
      throw new Error("That PNG is damaged: it has no header or no pixels.");

    if(header.interlace)
      throw new Error("That PNG is interlaced, which a PDF here can't take: save it without interlacing.");

    const { width, height, depth, type } = header;
    const channels = type == 0 ? 1 : type == 2 ? 3 : type == 3 ? 1 : type == 4 ? 2 : type == 6 ? 4 : 0;

    if(!channels || ![1, 2, 4, 8, 16].includes(depth))
      throw new Error(`That PNG's colour type ${type} at ${depth} bits isn't one a PDF here takes.`);

    const bitsPerPixel = channels * depth;
    const stride = Math.ceil(width * bitsPerPixel / 8);
    const raw = inflateSync(Buffer.concat(data));

    if(raw.length < (stride + 1) * height)
      throw new Error("That PNG is damaged: it has fewer pixels than its header says.");

    const lines = ImageFile.unfilter(raw, width, height, stride, Math.max(1, bitsPerPixel >> 3));
    // Every sample as one byte: low bit depths scaled up (a palette's left as the index), 16 bits cut to the high byte.
    const samples = Buffer.alloc(width * height * channels);

    for(let row = 0; row < height; row++) {
      for(let column = 0; column < width * channels; column++) {
        let value: number;

        if(depth == 8)
          value = lines[row * stride + column]!;
        else if(depth == 16)
          value = lines[row * stride + column * 2]!;
        else {
          const bit = column * depth;
          const byte = lines[row * stride + (bit >> 3)]!;

          value = (byte >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);

          if(type != 3)
            value = Math.round(value * 255 / ((1 << depth) - 1));
        }

        samples[row * width * channels + column] = value;
      }
    }

    const base = `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /BitsPerComponent 8`;
    const gray = (alpha: Buffer) => ({ entries: `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceGray /BitsPerComponent 8`, data: alpha });

    if(type == 0 || type == 2)
      return { id, width, height, compress: true, data: samples, entries: `${base} /ColorSpace ${type == 0 ? "/DeviceGray" : "/DeviceRGB"}` };

    if(type == 3) {
      const entries = palette.length / 3;
      const alpha = Buffer.alloc(width * height, 255);
      let transparent = false;

      for(let index = 0; index < samples.length; index++) {
        const given = transparency[samples[index]!];

        if(given !== undefined && given != 255) {
          alpha[index] = given;
          transparent = true;
        }
      }

      return {
        id, width, height, compress: true, data: samples,
        entries: `${base} /ColorSpace [/Indexed /DeviceRGB ${entries - 1} <${palette.toString("hex").toUpperCase()}>]`,
        mask: transparent ? gray(alpha) : undefined,
      };
    }

    const colours = channels - 1;
    const pixels = Buffer.alloc(width * height * colours);
    const alpha = Buffer.alloc(width * height);

    for(let pixel = 0; pixel < width * height; pixel++) {
      for(let channel = 0; channel < colours; channel++)
        pixels[pixel * colours + channel] = samples[pixel * channels + channel]!;

      alpha[pixel] = samples[pixel * channels + colours]!;
    }

    return { id, width, height, compress: true, data: pixels, entries: `${base} /ColorSpace ${colours == 1 ? "/DeviceGray" : "/DeviceRGB"}`, mask: gray(alpha) };
  }

  // PNG's scanline filters undone: each line's filter byte says how it's coded against the pixel before, the line above, or both.
  private static unfilter(raw: Buffer, width: number, height: number, stride: number, bytesPerPixel: number): Buffer {
    const out = Buffer.alloc(stride * height);

    for(let row = 0; row < height; row++) {
      const filter = raw[row * (stride + 1)]!;
      const source = row * (stride + 1) + 1;
      const target = row * stride;

      for(let index = 0; index < stride; index++) {
        const left = index >= bytesPerPixel ? out[target + index - bytesPerPixel]! : 0;
        const up = row ? out[target - stride + index]! : 0;
        const corner = row && index >= bytesPerPixel ? out[target - stride + index - bytesPerPixel]! : 0;
        let value = raw[source + index]!;

        if(filter == 1)
          value += left;
        else if(filter == 2)
          value += up;
        else if(filter == 3)
          value += (left + up) >> 1;
        else if(filter == 4) {
          const estimate = left + up - corner;
          const toLeft = Math.abs(estimate - left);
          const toUp = Math.abs(estimate - up);
          const toCorner = Math.abs(estimate - corner);

          value += toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner;
        } else if(filter > 4)
          throw new Error(`That PNG has a scanline filter of ${filter}, which PNG doesn't have: it's damaged.`);

        out[target + index] = value & 0xff;
      }
    }

    void width;

    return out;
  }
}
