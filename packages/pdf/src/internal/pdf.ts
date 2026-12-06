// ---------- Colours and measures ----------

// A colour as the three numbers PDF paints with, each 0 to 1.
export type Colour = readonly [number, number, number];

export interface Edges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const BLACK: Colour = [0, 0, 0];

// A few colours by name, as HTML and CSS have them.
const NAMED_COLOURS: Readonly<Record<string, string>> = {
  black: "000000", white: "ffffff", red: "ff0000", green: "008000", blue: "0000ff", yellow: "ffff00", orange: "ffa500", purple: "800080", gray: "808080", grey: "808080",
  silver: "c0c0c0", maroon: "800000", navy: "000080", teal: "008080", lime: "00ff00", aqua: "00ffff", fuchsia: "ff00ff", olive: "808000", lightgray: "d3d3d3", lightgrey: "d3d3d3",
  darkgray: "a9a9a9", darkgrey: "a9a9a9", whitesmoke: "f5f5f5", gainsboro: "dcdcdc", brown: "a52a2a", pink: "ffc0cb", gold: "ffd700", crimson: "dc143c", darkblue: "00008b",
  darkred: "8b0000", darkgreen: "006400", lightblue: "add8e6", lightgreen: "90ee90", steelblue: "4682b4", tomato: "ff6347", coral: "ff7f50", indigo: "4b0082", transparent: "",
};

// A colour from `#rgb`, `#rrggbb`, `rgb(r, g, b)`, a name, or the three numbers (0 to 255); null for what isn't one, or `transparent`.
export function colourOf(value: string | readonly [number, number, number] | null | undefined): Colour | null {
  if(value === null || value === undefined)
    return null;

  if(typeof value != "string")
    return [value[0] / 255, value[1] / 255, value[2] / 255];

  const text = value.trim().toLowerCase();
  const named = NAMED_COLOURS[text];
  const hex = named !== undefined ? named : text.startsWith("#") ? text.slice(1) : "";
  const full = hex.length == 3 ? [...hex].map(letter => letter + letter).join("") : hex;

  if(/^[0-9a-f]{6}$/.test(full))
    return [parseInt(full.slice(0, 2), 16) / 255, parseInt(full.slice(2, 4), 16) / 255, parseInt(full.slice(4, 6), 16) / 255];

  const rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)/.exec(text);

  return rgb ? [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255] : null;
}

// A colour as the operands of PDF's `rg` (fill) or `RG` (stroke).
export function colourOperands(colour: Colour): string {
  return colour.map(part => Number(part.toFixed(4))).join(" ");
}

// A number as PDF writes it: no exponent, no more than 3 decimals.
export function num(value: number): string {
  return Number(value.toFixed(3)).toString();
}

export const PAGE_SIZES: Readonly<Record<string, readonly [number, number]>> = {
  A3: [841.89, 1190.55],
  A4: [595.28, 841.89],
  A5: [419.53, 595.28],
  B5: [498.9, 708.66],
  letter: [612, 792],
  legal: [612, 1008],
};

// A margin or a padding given as a number, [vertical, horizontal], [top, right, bottom, left] or an object, as its four edges.
export function edgesOf(value: number | readonly number[] | Partial<Edges> | undefined, fallback = 0): Edges {
  if(value === undefined)
    return { top: fallback, right: fallback, bottom: fallback, left: fallback };

  if(typeof value == "number")
    return { top: value, right: value, bottom: value, left: value };

  if(Array.isArray(value)) {
    const given = value as readonly number[];

    if(given.length == 2)
      return { top: given[0] ?? 0, right: given[1] ?? 0, bottom: given[0] ?? 0, left: given[1] ?? 0 };

    return { top: given[0] ?? 0, right: given[1] ?? 0, bottom: given[2] ?? 0, left: given[3] ?? 0 };
  }

  const edges = value as Partial<Edges>;

  return { top: edges.top ?? fallback, right: edges.right ?? fallback, bottom: edges.bottom ?? fallback, left: edges.left ?? fallback };
}

// ---------- Text encodings ----------

// WinAnsiEncoding (Windows-1252), which the standard fonts are set in: its codes 128 to 159, which aren't Latin-1's.
const WIN_ANSI_SPECIAL: Readonly<Record<number, number>> = {
  128: 0x20ac, 130: 0x201a, 131: 0x0192, 132: 0x201e, 133: 0x2026, 134: 0x2020, 135: 0x2021, 136: 0x02c6, 137: 0x2030, 138: 0x0160, 139: 0x2039, 140: 0x0152, 142: 0x017d,
  145: 0x2018, 146: 0x2019, 147: 0x201c, 148: 0x201d, 149: 0x2022, 150: 0x2013, 151: 0x2014, 152: 0x02dc, 153: 0x2122, 154: 0x0161, 155: 0x203a, 156: 0x0153, 158: 0x017e, 159: 0x0178,
};

// The WinAnsi code of a character, or undefined if the encoding has none.
export const WIN_ANSI_CODES: ReadonlyMap<number, number> = (() => {
  const codes = new Map<number, number>();

  for(let code = 32; code <= 255; code++) {
    if(code == 127 || code == 129 || code == 141 || code == 143 || code == 144 || code == 157)
      continue;

    codes.set(WIN_ANSI_SPECIAL[code] ?? code, code);
  }

  return codes;
})();

// Bytes as a PDF hex string: <48656C6C6F>.
export function hexString(bytes: Uint8Array): string {
  return `<${Buffer.from(bytes).toString("hex").toUpperCase()}>`;
}

// Text as a PDF literal string, for what a viewer shows as text (a title, a link): UTF-16BE with its byte order mark, as PDF has it.
export function textString(text: string): string {
  return hexString(Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(text, "utf16le").swap16()]));
}

// A name in a PDF dictionary: letters, digits, the rest as #XX.
export function pdfName(name: string): string {
  return `/${name.replace(/[^A-Za-z0-9._-]/g, character => `#${character.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()}`)}`;
}

// A moment as PDF writes dates: D:20261129083000Z.
export function pdfDate(date: Date): string {
  return `D:${date.toISOString().replace(/[-:T]/g, "").slice(0, 14)}Z`;
}

// ---------- The tree a document is laid out from ----------

export interface TextStyle {
  readonly families: readonly string[];
  readonly size: number;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly colour: Colour;
  readonly underline: boolean;
  readonly strike: boolean;
}

// Text in one style, with where it links to, if it does.
export interface Run {
  readonly text: string;
  readonly style: TextStyle;
  readonly link?: string | undefined;
  // An inline image, drawn in the line in place of text.
  readonly image?: { readonly image: ImageData; readonly width: number; readonly height: number } | undefined;
}

export type Align = "left" | "right" | "centre" | "justify";

export interface Line {
  readonly width: number;
  readonly height: number;
  readonly baseline: number;
  readonly items: readonly LineItem[];
}

// Text of one face, which a word is cut into where a character needs another.
export interface Segment {
  readonly text: string;
  readonly face: Face;
  readonly width: number;
}

export interface LineItem {
  readonly segments: readonly Segment[];
  readonly x: number;
  readonly width: number;
  readonly style: TextStyle;
  readonly link: string | undefined;
  readonly space: boolean;
  readonly image: { readonly image: ImageData; readonly width: number; readonly height: number } | undefined;
}

export interface ParagraphNode {
  readonly kind: "paragraph";
  readonly runs: readonly Run[];
  readonly align: Align;
  readonly lineHeight: number;
  readonly indent: number;
  readonly preformatted: boolean;
  readonly margin: Edges;
  readonly breakBefore: boolean;
  readonly keepWithNext: boolean;
}

export interface BorderSide {
  readonly width: number;
  readonly colour: Colour;
}

export interface BoxNode {
  readonly kind: "box";
  readonly children: readonly Node[];
  readonly margin: Edges;
  readonly padding: Edges;
  readonly border: { readonly top: BorderSide | null; readonly right: BorderSide | null; readonly bottom: BorderSide | null; readonly left: BorderSide | null };
  readonly background: Colour | null;
  // A width of its own, in points; the box sits left, centre or right in what it's in.
  readonly width: number | null;
  readonly align: "left" | "centre" | "right";
  readonly marker: Run | null;
  readonly breakBefore: boolean;
  readonly breakAfter: boolean;
  readonly avoidBreak: boolean;
  // As tall as this at least, and no wider than this.
  readonly height?: number | null;
  readonly maxWidth?: number | null;
  // A width as a fraction of what it's in, for a percentage.
  readonly fraction?: number | null;
  // The line height of the marker, so it sits on the first line's baseline.
  readonly markerLineHeight?: number;
}

export interface RuleNode {
  readonly kind: "rule";
  readonly thickness: number;
  readonly colour: Colour;
  readonly margin: Edges;
}

export interface ImageNode {
  readonly kind: "image";
  readonly image: ImageData;
  readonly width: number;
  readonly height: number;
  readonly align: "left" | "centre" | "right";
  readonly margin: Edges;
}

export interface SpaceNode {
  readonly kind: "space";
  readonly height: number;
}

export interface BreakNode {
  readonly kind: "break";
}

export interface TableCell {
  readonly children: readonly Node[];
  readonly colspan: number;
  readonly padding: Edges;
  readonly border: BoxNode["border"];
  readonly background: Colour | null;
  readonly valign: "top" | "middle" | "bottom";
  // As tall as this at least, in points.
  readonly height?: number | null;
  // Room outside its border and background, which the row leaves round it (a flex or grid item's margin).
  readonly margin?: Edges;
  // A share of the room left over, as `flex-grow` or `fr` is; `growFromZero` for one that starts from nothing (`flex: 1`, `1fr`) rather than from what's in it.
  readonly grow?: number;
  readonly growFromZero?: boolean;
  // A width asked for, in points, or as a fraction of the table (0 to 1).
  readonly width: { readonly points: number } | { readonly fraction: number } | null;
}

export interface TableNode {
  readonly kind: "table";
  readonly rows: readonly (readonly TableCell[])[];
  // How many of the first rows are headings, which are set again at the top of each page the table runs onto.
  readonly headerRows: number;
  // Width in points, or null for as wide as there's room.
  readonly width: { readonly points: number } | { readonly fraction: number } | null;
  readonly margin: Edges;
  // The lines of a grid, round every cell, if any.
  readonly grid: BorderSide | null;
  readonly align: "left" | "centre" | "right";
  // Columns as wide as they ask, and room over left empty rather than shared out, as a flex row's is (H58).
  readonly packed?: boolean;
}

export type Node = ParagraphNode | BoxNode | RuleNode | ImageNode | SpaceNode | BreakNode | TableNode;

// An image read, ready to be written to a PDF.
export interface ImageData {
  readonly id: number;
  readonly width: number;
  readonly height: number;
  // The PDF dictionary entries of the image's XObject, and its bytes (already in the filter the entries say).
  readonly entries: string;
  readonly data: Buffer;
  // Whether `data` is to be deflated as it's written (false for JPEG, which is its own filter).
  readonly compress: boolean;
  // A soft mask (transparency) as its own image, if it has one.
  readonly mask?: { readonly entries: string; readonly data: Buffer } | undefined;
}

export const NO_BORDER = { top: null, right: null, bottom: null, left: null } as const;

export const NO_EDGES: Edges = { top: 0, right: 0, bottom: 0, left: 0 };

// ---------- Fonts ----------

// A font as a document sets text in it: whether it has a character, how wide each is, its measures, the text as the operand PDF shows, and writing it into the file.
export interface Face {
  readonly key: string;
  readonly ascent: number;
  readonly descent: number;
  has(codePoint: number): boolean;
  // A character's width in thousandths of an em.
  width(codePoint: number): number;
  // Text this face has every character of, as the hex string PDF's Tj shows; notes what's used, for a font that's embedded in part.
  encode(text: string): string;
  // Writes the font's objects, and gives the number of the one a page's resources name.
  write(writer: import("#pdf/PdfWriter").default): number;
}

// What a family's faces are made of: each of its four variants a file's bytes, its path, or a collection's face.
export type FontSource = Uint8Array | string | { readonly path?: string; readonly data?: Uint8Array; readonly face?: number };

// ---------- Layout ----------

// What's drawn on a page: in layers, so backgrounds are under text and text under rules; the links that go on it; and the fonts and images it uses.
export interface LaidOutPage {
  readonly back: string[];
  readonly text: string[];
  readonly front: string[];
  readonly links: { readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly uri: string }[];
  readonly images: Set<ImageData>;
  readonly faces: Set<Face>;
}

export const LINES = new WeakMap<ParagraphNode, Map<number, readonly Line[]>>();
export const EPSILON = 0.01;

// A TrueType font's measures, in thousandths of an em unless said: what a PDF's font descriptor needs.
export interface TrueTypeInfo {
  readonly unitsPerEm: number;
  readonly glyphs: number;
  readonly postScriptName: string;
  readonly family: string;
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  readonly bbox: readonly [number, number, number, number];
  readonly italicAngle: number;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly fixedPitch: boolean;
}

// A family's faces: its regular one, and the bold, italic and bold italic it has.
export interface FontVariants {
  regular: import("#pdf/EmbeddedFace").default;
  bold?: import("#pdf/EmbeddedFace").default;
  italic?: import("#pdf/EmbeddedFace").default;
  boldItalic?: import("#pdf/EmbeddedFace").default;
}
