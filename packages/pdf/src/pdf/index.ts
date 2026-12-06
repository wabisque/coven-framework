export { default as Pdf } from "#pdf/Pdf";
export { default as PdfDocument } from "#pdf/PdfDocument";

// A page's size: a paper by name, or [width, height] in points (72 to the inch).
export type PdfSize = "A3" | "A4" | "A5" | "B5" | "letter" | "legal" | readonly [number, number];

export interface PdfEdges {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
}

// A margin or padding in points: one number for every side, [vertical, horizontal], [top, right, bottom, left], or an object.
export type PdfMargin = number | readonly number[] | PdfEdges;

// How a document is set up (H41): the paper, its orientation and margins, the font text is set in unless said (`Helvetica`, `Times` or `Courier`, or a family registered with
// `registerFont()`), its size, line height (a multiple of the size) and colour, and what a viewer shows of it: title, author, subject, keywords, the program that made it.
export interface PdfOptions {
  readonly size?: PdfSize;
  readonly orientation?: "portrait" | "landscape";
  readonly margin?: PdfMargin;
  readonly font?: string;
  readonly fontSize?: number;
  readonly lineHeight?: number;
  readonly colour?: string;
  readonly title?: string;
  readonly author?: string;
  readonly subject?: string;
  readonly keywords?: readonly string[];
  readonly creator?: string;
  readonly created?: Date;
}

// How some text looks: size in points, bold, italic, underline, strike, a colour (`#1F4E79`, `rgb(31, 78, 121)`, `navy`), a family, and a link it goes to.
export interface PdfRunStyle {
  readonly size?: number;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly underline?: boolean;
  readonly strike?: boolean;
  readonly colour?: string;
  readonly font?: string;
  readonly link?: string;
}

// A paragraph's look: the run's, with how it's aligned, its line height, how far its first line is indented, and its margin (6 points below, unless said).
export interface PdfTextOptions extends PdfRunStyle {
  readonly align?: "left" | "right" | "centre" | "justify";
  readonly lineHeight?: number;
  readonly indent?: number;
  readonly margin?: PdfMargin;
}

// A piece of a paragraph: text, or text with a look of its own.
export type PdfRun = string | (PdfRunStyle & { readonly text: string });

// A table's column: its heading, where its values come from (the row's property `key`, or `value(row)`), its width (points, or `"30%"` of the table; the rest share what's left by
// what they hold), alignment (numbers are right-aligned unless said) and how a value is written (`format`).
export interface PdfColumn<TRow = Record<string, unknown>> {
  readonly header: string;
  readonly key?: string;
  readonly value?: (row: TRow) => unknown;
  readonly width?: number | string;
  readonly align?: "left" | "right" | "centre";
  readonly format?: (value: unknown, row: TRow) => string;
}

// A table: its columns and its rows, with a heading row set again at the top of each page it runs onto (`header: false` for none), a light grid (`grid: false` for none), a
// shaded heading (`headerFill`, `headerColour`), shaded alternate rows (`zebra`), padding in each cell, its text's size, and its width (points, or `"100%"`).
export interface PdfTableOptions<TRow = Record<string, unknown>> {
  readonly columns: readonly PdfColumn<TRow>[];
  readonly rows: Iterable<TRow>;
  readonly header?: boolean;
  readonly grid?: string | false;
  readonly headerFill?: string;
  readonly headerColour?: string;
  readonly zebra?: string | boolean;
  readonly padding?: PdfMargin;
  readonly size?: number;
  readonly width?: number | string;
  readonly margin?: PdfMargin;
}

export interface PdfImageOptions {
  // Size in points; one given, the other follows the picture's shape; none, the picture's own (a pixel is 3/4 of a point), within the page.
  readonly width?: number;
  readonly height?: number;
  readonly align?: "left" | "centre" | "right";
  readonly margin?: PdfMargin;
}

export interface PdfBoxOptions {
  readonly padding?: PdfMargin;
  readonly margin?: PdfMargin;
  readonly background?: string;
  readonly border?: { readonly width: number; readonly colour: string };
  readonly width?: number;
  readonly align?: "left" | "centre" | "right";
}

// A running header or footer: text with `{page}` and `{pages}` in it, or a function of the page's number and how many there are.
export interface PdfPageText {
  readonly text: string | ((page: number, pages: number) => string);
  readonly align?: "left" | "right" | "centre";
  readonly size?: number;
  readonly colour?: string;
  readonly font?: string;
}

// A font file, for a family: its bytes, its path, or a face of a collection.
export type PdfFontSource = Uint8Array | string | { readonly path?: string; readonly data?: Uint8Array; readonly face?: number };

// What HTML is laid out with (H41): the family, size (points, 12 unless the document says) and colour text starts as; `css` added after the page's own styles; and `resolveImage`, which
// gives the bytes (or the path) of an `<img src>` that isn't a `data:` address — nothing is fetched or read from disk unless it says.
export interface PdfHtmlOptions {
  readonly font?: string;
  readonly fontSize?: number;
  readonly colour?: string;
  readonly css?: string;
  readonly resolveImage?: (src: string) => Uint8Array | string | null | undefined;
  // Gives the bytes (or the path) of a `url()` in an `@font-face` that isn't a `data:` address (H58): a TrueType font — WOFF and OpenType/CFF aren't read. Nothing is loaded unless it says.
  readonly resolveFont?: (src: string) => Uint8Array | string | null | undefined;
}
