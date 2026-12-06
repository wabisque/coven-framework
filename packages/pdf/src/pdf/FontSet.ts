import { readFileSync } from "node:fs";
import type { Face, FontSource, FontVariants } from "#internal/pdf";
import EmbeddedFace from "#pdf/EmbeddedFace";
import StandardFace from "#pdf/StandardFace";
import TrueType from "#pdf/TrueType";

// The fonts a document can set text in (H41): the standard ones by their families' names and the usual aliases (Arial and sans-serif are Helvetica; Times New Roman and serif
// are Times; Courier New and monospace are Courier), and TrueType families registered by name, each of up to four variants. For a character the face asked for lacks, there's the
// next face that has it: a registered family marked to fall back, then Helvetica.
export default class FontSet {
  private readonly families = new Map<string, FontVariants>();
  private readonly fallbacks: string[] = [];
  private readonly standard = new Map<string, StandardFace>();
  private serial = 0;

  // Registers a family by a name documents use. A variant not given is the regular face, not an imitation. `fallback: true` makes it the face for characters the others lack.
  register(family: string, variants: { regular: FontSource; bold?: FontSource; italic?: FontSource; boldItalic?: FontSource }, options: { fallback?: boolean } = {}): void {
    const read = (source: FontSource | undefined) => source === undefined ? undefined : new EmbeddedFace(`E${++this.serial}`, TrueType.parse(...this.bytesOf(source)));
    const regular = read(variants.regular);

    if(!regular)
      throw new Error(`The font family "${family}" needs a regular face.`);

    const entry: FontVariants = { regular };
    const bold = read(variants.bold);
    const italic = read(variants.italic);
    const boldItalic = read(variants.boldItalic);

    if(bold) entry.bold = bold;
    if(italic) entry.italic = italic;
    if(boldItalic) entry.boldItalic = boldItalic;

    this.families.set(family.toLowerCase(), entry);

    if(options.fallback)
      this.fallbacks.push(family.toLowerCase());
  }

  // Whether a family is registered, by the app or by an `@font-face`.
  has(family: string): boolean {
    return this.families.has(family.toLowerCase());
  }

  // Whether bytes are a TrueType font Coven can embed (not WOFF, not OpenType with PostScript outlines).
  static usable(bytes: Uint8Array): boolean {
    try {
      TrueType.parse(bytes);

      return true;
    } catch {
      return false;
    }
  }

  // The faces to set text in, best first: the families asked for (the first that exists, and the others after it), then the fallbacks, then Helvetica.
  faces(families: readonly string[], bold: boolean, italic: boolean): Face[] {
    const found: Face[] = [];
    const add = (face: Face | undefined) => {
      if(face && !found.includes(face))
        found.push(face);
    };

    for(const name of [...families.map(family => family.trim().replace(/^["']|["']$/g, "").toLowerCase()), ...this.fallbacks])
      add(this.faceOf(name, bold, italic));

    add(this.standardFace("helvetica", bold, italic));

    return found;
  }

  // Every face used, standard and embedded, for writing the document's fonts.
  all(): Face[] {
    return [...this.standard.values(), ...[...this.families.values()].flatMap(variants => [variants.regular, variants.bold, variants.italic, variants.boldItalic].filter((face): face is EmbeddedFace => face !== undefined))];
  }

  private faceOf(name: string, bold: boolean, italic: boolean): Face | undefined {
    const custom = this.families.get(name);

    if(custom)
      return (bold && italic ? custom.boldItalic : undefined) ?? (bold ? custom.bold : undefined) ?? (italic && !bold ? custom.italic : undefined) ?? custom.regular;

    return this.standardFace(name, bold, italic);
  }

  private standardFace(name: string, bold: boolean, italic: boolean): StandardFace | undefined {
    const family = /^(helvetica|arial|sans-serif|system-ui|verdana|tahoma|calibri|segoe ui)$/.test(name) ? "Helvetica"
      : /^(times|times new roman|serif|georgia|garamond|cambria)$/.test(name) ? "Times"
        : /^(courier|courier new|monospace|consolas|menlo|monaco)$/.test(name) ? "Courier" : null;

    if(!family)
      return undefined;

    const postScript = family == "Times"
      ? `Times-${bold && italic ? "BoldItalic" : bold ? "Bold" : italic ? "Italic" : "Roman"}`
      : `${family}${bold || italic ? "-" : ""}${bold ? "Bold" : ""}${italic ? (family == "Helvetica" || family == "Courier" ? "Oblique" : "Italic") : ""}`;
    const known = this.standard.get(postScript);

    if(known)
      return known;

    const made = new StandardFace(postScript);

    this.standard.set(postScript, made);

    return made;
  }

  private bytesOf(source: FontSource): [Uint8Array, number] {
    if(typeof source == "string")
      return [readFileSync(source), 0];

    if(source instanceof Uint8Array)
      return [source, 0];

    const data = source.data ?? (source.path ? readFileSync(source.path) : null);

    if(!data)
      throw new Error("A font is its file's bytes, its path, or { path, face }.");

    return [data, source.face ?? 0];
  }
}
