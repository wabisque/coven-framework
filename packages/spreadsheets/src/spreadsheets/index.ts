export { default as Csv } from "#spreadsheets/Csv";
export { default as Workbook } from "#spreadsheets/Workbook";
export { default as Worksheet } from "#spreadsheets/Worksheet";

// A value a CSV field holds (H41): text, a number, a bigint, a boolean or a date (written ISO 8601); none is an empty field.
export type CsvValue = string | number | bigint | boolean | Date | null | undefined;

// How CSV is written: the one-character `delimiter` (a comma), the line ending `eol` (CRLF, as RFC 4180), a byte order mark `bom` so Excel reads UTF-8 (off), `quote`
// every field or only those that need it (`minimal`), and `guardFormulas` — a leading quote mark on text a spreadsheet would run as a formula (on).
export interface CsvOptions {
  readonly delimiter?: string;
  readonly eol?: string;
  readonly bom?: boolean;
  readonly quote?: "minimal" | "all";
  readonly guardFormulas?: boolean;
}

// What a table's columns say, for CSV and for a sheet: the heading, and where the value comes from — the row's property `key`, or `value(row)`; for a sheet also the
// column's `width` in characters (`"auto"` fits what's in it), its number `format` and its `style`.
export interface TableColumn<TRow = Record<string, unknown>> {
  readonly header: string;
  readonly key?: string;
  readonly value?: (row: TRow) => CellValue | StyledCell;
  readonly width?: number | "auto";
  readonly format?: string;
  readonly style?: CellStyle;
}

// A table to write: its columns and its rows. `headings: false` leaves the heading row out.
export interface CsvTable<TRow = Record<string, unknown>> {
  readonly columns: readonly { readonly header: string; readonly key?: string; readonly value?: (row: TRow) => CsvValue }[];
  readonly rows: Iterable<TRow>;
  readonly headings?: boolean;
}

// A formula in a cell, without its `=`: `{ formula: "SUM(B2:B9)" }`; `result` is what to show until Excel works it out (a viewer that doesn't calculate shows it).
export interface CellFormula {
  readonly formula: string;
  readonly result?: string | number | boolean;
}

// What a cell holds: text, a number, a bigint (a number if it's safe, text if it isn't), a boolean, a date, a formula, or nothing.
export type CellValue = string | number | bigint | boolean | Date | CellFormula | null | undefined;

// A cell with its own style, in a row of bare values.
export interface StyledCell {
  readonly value: CellValue;
  readonly style?: CellStyle;
}

export type BorderLine = "thin" | "medium" | "thick" | "dashed" | "dotted" | "double" | "hair";

export interface Border {
  readonly style: BorderLine;
  readonly colour?: string;
}

// How a cell looks: its font (`bold`, `italic`, `underline`, `strike`, `size` in points, `font`, `colour`), its `fill`, its alignment (`align`, `vertical`, `wrap`,
// `indent`), its number `format` (`#,##0.00`, `0%`, `yyyy-mm-dd`, or a name: `text`, `integer`, `number`, `money`, `percent`, `date`, `datetime`, `time`) and its
// `border` — one line for every side, or `{ top, right, bottom, left }`. Colours are `RRGGBB`, with or without `#`.
export interface CellStyle {
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly underline?: boolean;
  readonly strike?: boolean;
  readonly size?: number;
  readonly font?: string;
  readonly colour?: string;
  readonly fill?: string;
  readonly align?: "left" | "centre" | "right" | "justify";
  readonly vertical?: "top" | "centre" | "bottom";
  readonly wrap?: boolean;
  readonly indent?: number;
  readonly format?: string;
  readonly border?: BorderLine | Border | { readonly top?: BorderLine | Border; readonly right?: BorderLine | Border; readonly bottom?: BorderLine | Border; readonly left?: BorderLine | Border };
}

export type CellInput = CellValue | StyledCell;

// A row given by its columns' keys: `{ number: "INV-1", total: 1250.5 }`.
export type RowRecord = Readonly<Record<string, CellInput>>;

export interface ColumnsOptions {
  // How the heading row looks (bold, by default).
  readonly headerStyle?: CellStyle;
  // Keeps the heading row on screen as the sheet scrolls (on).
  readonly freezeHeader?: boolean;
  // A filter on each heading (off).
  readonly filter?: boolean;
}

export interface SheetOptions {
  readonly tabColour?: string;
  readonly gridlines?: boolean;
  readonly zoom?: number;
}

export interface PrintOptions {
  readonly orientation?: "portrait" | "landscape";
  // Fits the sheet to one page wide when it's printed.
  readonly fitToWidth?: boolean;
  readonly paper?: "A4" | "A3" | "A5" | "letter" | "legal";
}

// A workbook's properties, which Excel shows under File › Info.
export interface WorkbookProperties {
  readonly creator?: string;
  readonly title?: string;
  readonly subject?: string;
  readonly company?: string;
  readonly created?: Date;
}

// A file for a ZIP archive: its name inside it, and what it holds.
export interface ZipEntry {
  readonly name: string;
  readonly data: Uint8Array | string;
}
