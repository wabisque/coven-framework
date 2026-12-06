import type { CsvOptions, CsvTable, CsvValue } from "#spreadsheets";
import { csvField, csvOptionsOf, csvText } from "#internal/spreadsheets";

// CSV, as RFC 4180 has it (H41): `Csv.stringify(rows)` writes rows of values as text — a field quoted when it holds the delimiter, a quote, a line break or edge
// spaces, a quote doubled, lines ended with CRLF — and `Csv.parse(text)` reads it back. Excel opens UTF-8 only when the file starts with a byte order mark, so
// `bom: true` adds it; `delimiter: ";"` is for the locales whose Excel splits on that. Text that a spreadsheet would run as a formula (it starts with =, +, - or @)
// gets a leading quote mark unless `guardFormulas: false`, which CSV injection makes the safer default.
export default class Csv {
  // Rows of values as CSV text. A value is text, a number, a bigint, a boolean or a date (ISO 8601); none is an empty field.
  static stringify(rows: Iterable<readonly CsvValue[]>, options: CsvOptions = {}): string {
    const settings = csvOptionsOf(options);
    const lines: string[] = [];

    for(const row of rows)
      lines.push(row.map(value => csvField(csvText(value, settings.guardFormulas), settings)).join(settings.delimiter));

    return (settings.bom ? "﻿" : "") + lines.map(line => line + settings.eol).join("");
  }

  // A table as CSV: its headings, then each row's values, by each column's `key` or its `value()`.
  static table<TRow>(table: CsvTable<TRow>, options: CsvOptions = {}): string {
    const headings = table.columns.map(column => column.header);
    const rows = (function*() {
      for(const row of table.rows)
        yield table.columns.map(column => column.value ? column.value(row) : column.key === undefined ? undefined : (row as Record<string, CsvValue>)[column.key]);
    })();

    return Csv.stringify(table.headings === false ? rows : [headings, ...rows], options);
  }

  // CSV text as rows of text: a quoted field may hold the delimiter, quotes (doubled) and line breaks; CRLF, LF and CR all end a line; a byte order mark is dropped; the
  // last line's ending is optional. Nothing is a number or a date here — what a field means is the reader's.
  static parse(text: string, options: Pick<CsvOptions, "delimiter"> = {}): string[][] {
    const { delimiter } = csvOptionsOf(options);
    const source = text.startsWith("﻿") ? text.slice(1) : text;
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;
    let started = false;

    for(let index = 0; index < source.length; index++) {
      const letter = source[index] ?? "";

      if(quoted) {
        if(letter == '"' && source[index + 1] == '"') {
          field += '"';
          index++;
        } else if(letter == '"')
          quoted = false;
        else
          field += letter;

        continue;
      }

      if(letter == '"' && field === "") {
        quoted = true;
        started = true;
      } else if(letter == delimiter) {
        row.push(field);
        field = "";
        started = true;
      } else if(letter == "\r" || letter == "\n") {
        if(letter == "\r" && source[index + 1] == "\n")
          index++;

        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        started = false;
      } else {
        field += letter;
        started = true;
      }
    }

    if(quoted)
      throw new Error("The CSV ends inside a quoted field: a quote was opened and not closed.");

    if(started || field !== "")
      rows.push([...row, field]);

    return rows;
  }
}
