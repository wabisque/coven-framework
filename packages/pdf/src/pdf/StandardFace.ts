import type { Face } from "#internal/pdf";
import { WIN_ANSI_CODES } from "#internal/pdf";
import { STANDARD_WIDTHS } from "#internal/metrics";
import type PdfWriter from "#pdf/PdfWriter";

// One of PDF's 14 standard fonts (Helvetica, Times, Courier, each in four variants), which every viewer has and a file needn't carry: set in WinAnsiEncoding, so the
// Latin letters of Western European languages, the usual punctuation and the euro, pound and cent signs — and not ɛ, ɔ, ŋ or other scripts, which a TrueType font
// registered with the document covers.
export default class StandardFace implements Face {
  readonly key: string;
  readonly ascent: number;
  readonly descent: number;
  private readonly widths: readonly number[];

  // `name` is the font's PostScript name: Helvetica-Bold, Times-Italic, Courier.
  constructor(name: string) {
    const widths = STANDARD_WIDTHS[name];

    if(!widths)
      throw new Error(`${name} isn't one of the standard fonts.`);

    this.key = name;
    this.widths = widths;
    this.ascent = name.startsWith("Times") ? 891 : name.startsWith("Courier") ? 833 : 905;
    this.descent = name.startsWith("Times") ? 216 : name.startsWith("Courier") ? 300 : 212;
  }

  has(codePoint: number): boolean {
    return WIN_ANSI_CODES.has(codePoint);
  }

  width(codePoint: number): number {
    const code = WIN_ANSI_CODES.get(codePoint);

    return code === undefined ? 0 : this.widths[code - 32] ?? 0;
  }

  encode(text: string): string {
    const bytes: number[] = [];

    for(const letter of text)
      bytes.push(WIN_ANSI_CODES.get(letter.codePointAt(0) ?? 63) ?? 63);

    return `<${Buffer.from(bytes).toString("hex").toUpperCase()}>`;
  }

  write(writer: PdfWriter): number {
    return writer.add(`<< /Type /Font /Subtype /Type1 /BaseFont /${this.key} /Encoding /WinAnsiEncoding >>`);
  }
}
