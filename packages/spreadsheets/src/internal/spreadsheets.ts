import type { CellStyle, CellValue, CsvOptions, CsvValue, StyledCell } from "#spreadsheets";

// What XML can't hold — controls other than tab, line feed and carriage return, lone surrogates, U+FFFE and U+FFFF — left out, and what it escapes, escaped.
export function xmlText(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// A column's letters: 1 is A, 26 is Z, 27 is AA.
export function columnName(index: number): string {
  let name = "";

  for(let rest = index; rest > 0; rest = Math.floor((rest - 1) / 26))
    name = String.fromCharCode(65 + (rest - 1) % 26) + name;

  return name;
}

// A column's number from its letters.
export function columnIndex(name: string): number {
  let index = 0;

  for(const letter of name.toUpperCase())
    index = index * 26 + letter.charCodeAt(0) - 64;

  return index;
}

export const MOST_ROWS = 1_048_576;
export const MOST_COLUMNS = 16_384;

// "B7" as its column and row, or an error saying what an address is.
export function addressParts(address: string): { column: number; row: number } {
  const match = /^([A-Za-z]{1,3})([1-9]\d{0,6})$/.exec(address);
  const column = match ? columnIndex(match[1] ?? "") : 0;
  const row = match ? Number(match[2]) : 0;

  if(!match || column > MOST_COLUMNS || row > MOST_ROWS)
    throw new Error(`"${address}" isn't a cell's address: its column's letters and its row's number, as B7.`);

  return { column, row };
}

export function rangeParts(range: string): { from: { column: number; row: number }; to: { column: number; row: number } } {
  const [first, second, ...rest] = range.split(":");

  if(!first || !second || rest.length)
    throw new Error(`"${range}" isn't a range: two cells' addresses with a colon between, as A1:D1.`);

  const from = addressParts(first);
  const to = addressParts(second);

  return { from: { column: Math.min(from.column, to.column), row: Math.min(from.row, to.row) }, to: { column: Math.max(from.column, to.column), row: Math.max(from.row, to.row) } };
}

// A date as Excel counts them: the days since 30 December 1899, with the time of day as a fraction (UTC).
export function serialOf(date: Date): number {
  return (date.getTime() - Date.UTC(1899, 11, 30)) / 86_400_000;
}

// Whether a value is a styled cell, `{ value, style }`, not a date or a formula.
export function isStyledCell(value: unknown): value is StyledCell {
  return typeof value == "object" && value !== null && !(value instanceof Date) && "value" in value;
}

// What a cell holds, whether it was given bare or styled.
export function valueOf(given: CellValue | StyledCell): CellValue {
  return isStyledCell(given) ? given.value : given;
}

// How an Excel format is named: a few by words (`date`, `money`), the rest as Excel writes them (`#,##0.00`, `0.0%`).
export const NAMED_FORMATS: Readonly<Record<string, string>> = {
  text: "@",
  integer: "0",
  number: "#,##0.00",
  money: "#,##0.00",
  percent: "0.00%",
  date: "yyyy-mm-dd",
  datetime: "yyyy-mm-dd hh:mm",
  time: "hh:mm:ss",
};

// The formats Excel has by number, which need no declaring.
export const BUILT_IN_FORMATS: Readonly<Record<string, number>> = {
  General: 0, "0": 1, "0.00": 2, "#,##0": 3, "#,##0.00": 4, "0%": 9, "0.00%": 10, "mm-dd-yy": 14, "@": 49,
};

// A cell's style once a column's has been laid under it.
export function mergedStyle(base: CellStyle | undefined, over: CellStyle | undefined): CellStyle | undefined {
  return base && over ? { ...base, ...over } : over ?? base;
}

// ---------- CSV ----------

const DEFAULT_CSV: Required<CsvOptions> = { delimiter: ",", eol: "\r\n", bom: false, quote: "minimal", guardFormulas: true };

export function csvOptionsOf(options: CsvOptions): Required<CsvOptions> {
  const merged = { ...DEFAULT_CSV, ...options };

  if(!merged.delimiter || [...merged.delimiter].length != 1 || /["\r\n]/.test(merged.delimiter))
    throw new Error("A CSV's delimiter is one character that isn't a quote or a line break: a comma, a semicolon, a tab.");

  return merged;
}

// A value as the text a CSV field holds, before it's quoted: nothing for none, a date as ISO 8601.
export function csvText(value: CsvValue, guardFormulas: boolean): string {
  if(value === null || value === undefined)
    return "";

  if(typeof value == "number")
    return Number.isFinite(value) ? String(value) : "";

  if(typeof value == "boolean")
    return value ? "true" : "false";

  if(typeof value == "bigint")
    return String(value);

  if(value instanceof Date)
    return Number.isNaN(value.getTime()) ? "" : value.toISOString();

  // A spreadsheet runs a cell that starts with =, +, - or @ as a formula (CSV injection): text that does is given a leading quote mark, which it shows and doesn't run.
  // Numbers as text (-12.5) aren't formulas.
  return guardFormulas && /^[=+\-@\t\r]/.test(value) && !/^[+-]?\d+(\.\d+)?$/.test(value) ? `'${value}` : value;
}

// A field, quoted when it holds the delimiter, a quote, a line break or edge spaces — or always, if asked.
export function csvField(text: string, options: Required<CsvOptions>): string {
  const needs = options.quote == "all" || text.includes(options.delimiter) || /["\r\n]/.test(text) || /^\s|\s$/.test(text);

  return needs ? `"${text.replace(/"/g, '""')}"` : text;
}

// ---------- ZIP ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);

  for(let index = 0; index < 256; index++) {
    let value = index;

    for(let bit = 0; bit < 8; bit++)
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;

    table[index] = value >>> 0;
  }

  return table;
})();

// A checksum as ZIP keeps them (CRC-32).
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;

  for(const byte of data)
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);

  return (crc ^ 0xffffffff) >>> 0;
}

// A moment as ZIP's two 16-bit fields keep it (MS-DOS, local time, two seconds apart).
export function dosTime(date: Date): { time: number; date: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: (Math.max(0, date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

// Paper's numbers in a sheet's page setup.
export const PAPER = { letter: 1, legal: 5, A3: 8, A4: 9, A5: 11 } as const;
