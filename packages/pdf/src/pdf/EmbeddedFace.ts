import { createHash } from "node:crypto";
import type { Face } from "#internal/pdf";
import type PdfWriter from "#pdf/PdfWriter";
import type TrueType from "#pdf/TrueType";

// A TrueType font embedded in the PDF (H41), as a composite font with glyph numbers as its codes (Identity-H): any character the font has, in any script. Only the glyphs
// the document uses go into the file, with a map back to the characters so the text can still be searched and copied.
export default class EmbeddedFace implements Face {
  readonly key: string;
  readonly ascent: number;
  readonly descent: number;
  private readonly font: TrueType;
  private readonly used = new Map<number, number>();

  constructor(key: string, font: TrueType) {
    this.key = key;
    this.font = font;
    this.ascent = font.info.ascent;
    this.descent = -font.info.descent;
  }

  has(codePoint: number): boolean {
    return this.font.has(codePoint);
  }

  width(codePoint: number): number {
    return this.font.width(this.font.glyphOf(codePoint));
  }

  encode(text: string): string {
    let hex = "";

    for(const letter of text) {
      const codePoint = letter.codePointAt(0) ?? 0;
      const glyph = this.font.glyphOf(codePoint);

      this.used.set(glyph, codePoint);
      hex += glyph.toString(16).padStart(4, "0").toUpperCase();
    }

    return `<${hex}>`;
  }

  write(writer: PdfWriter): number {
    const glyphs = [...this.used.keys()].sort((a, b) => a - b);
    const info = this.font.info;
    const tag = createHash("sha1").update(glyphs.join(",")).digest("hex").slice(0, 6).toUpperCase().replace(/[0-9]/g, digit => String.fromCharCode(65 + Number(digit)));
    const name = `${tag}+${info.postScriptName}`;
    const file = this.font.subset(glyphs);
    const fontFile = writer.stream(`/Length1 ${file.length}`, file);
    const descriptor = writer.add(`<< /Type /FontDescriptor /FontName /${name} /Flags ${4 + (info.italic ? 64 : 0) + (info.fixedPitch ? 1 : 0)} /FontBBox [${info.bbox.join(" ")}] /ItalicAngle ${info.italicAngle} /Ascent ${info.ascent} /Descent ${info.descent} /CapHeight ${info.capHeight} /StemV ${info.bold ? 140 : 80} /FontFile2 ${fontFile} 0 R >>`);
    const widths = glyphs.map(glyph => `${glyph} [${this.font.width(glyph)}]`).join(" ");
    const cid = writer.add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /DW 1000 /W [${widths}] /CIDToGIDMap /Identity >>`);
    const toUnicode = writer.stream("", Buffer.from(this.toUnicode(glyphs), "latin1"));

    return writer.add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${toUnicode} 0 R >>`);
  }

  // The map from glyph numbers back to characters, so a viewer can search and copy the text.
  private toUnicode(glyphs: readonly number[]): string {
    const hex = (codePoint: number) => codePoint > 0xffff
      ? [0xd800 + ((codePoint - 0x10000) >> 10), 0xdc00 + ((codePoint - 0x10000) & 0x3ff)].map(unit => unit.toString(16).padStart(4, "0")).join("")
      : codePoint.toString(16).padStart(4, "0");
    const chunks: string[] = [];

    for(let at = 0; at < glyphs.length; at += 100)
      chunks.push(`${Math.min(100, glyphs.length - at)} beginbfchar\n${glyphs.slice(at, at + 100).map(glyph => `<${glyph.toString(16).padStart(4, "0")}> <${hex(this.used.get(glyph) ?? 0)}>`).join("\n")}\nendbfchar`);

    return `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${chunks.join("\n")}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
  }
}
