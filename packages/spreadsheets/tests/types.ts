// What TypeScript makes of spreadsheets (H41): a CSV's values, a table's columns for CSV and for a sheet, a cell as a value, a formula or a styled cell, and a style's options. Checked by
// `tsc -p packages/spreadsheets/tests`, never run.
import { Csv, Workbook } from "@coven-js/spreadsheets";
import type { CellStyle, TableColumn } from "@coven-js/spreadsheets";

interface Invoice {
  number: string;
  total: number;
  issued: Date;
}

export function spreadsheets(invoices: Invoice[]) {
  const text = Csv.stringify([["Number", "Total"], ["INV-1", 12.5], [null, new Date()]], { delimiter: ";", bom: true });
  // @ts-expect-error: a CSV value is text, a number, a bigint, a boolean, a date or none — not an object.
  Csv.stringify([[{ total: 1 }]]);
  // @ts-expect-error: the delimiter is text.
  Csv.stringify([["a"]], { delimiter: 59 });

  const columns: TableColumn<Invoice>[] = [
    { header: "Number", key: "number", width: 14 },
    { header: "Total", value: row => row.total / 100, format: "money" },
    { header: "Issued", key: "issued", width: "auto", style: { bold: true } },
  ];
  // @ts-expect-error: a column needs its heading.
  const headless: TableColumn<Invoice> = { key: "number" };
  // @ts-expect-error: a width is a number of characters, or "auto".
  const wide: TableColumn<Invoice> = { header: "A", width: "wide" };

  const csv = Csv.table({ columns: [{ header: "Number", key: "number" }, { header: "Total", value: (row: Invoice) => row.total }], rows: invoices });
  const book = Workbook.table(invoices, columns, { sheet: "Invoices" });
  const sheet = book.sheet("Totals");
  const style: CellStyle = { bold: true, fill: "FFF2CC", border: { top: "thin", bottom: { style: "double", colour: "000000" } }, align: "centre" };

  sheet.row(["a", 1, true, new Date(), null, { formula: "SUM(B2:B9)", result: 12 }, { value: 5, style }]);
  sheet.columns(columns).row({ number: "INV-1", total: 2 });
  // @ts-expect-error: an alignment is left, centre, right or justify.
  sheet.set("A1", 1, { align: "middle" });
  // @ts-expect-error: a border line is thin, medium, thick, dashed, dotted, double or hair.
  sheet.set("A1", 1, { border: "bold" });
  // @ts-expect-error: a cell is not a function.
  sheet.set("A1", () => 1);

  return [text, csv, headless, wide, book.toBuffer()];
}
