# @coven-js/spreadsheets

CSV and Excel (.xlsx) files, written by Coven itself with nothing installed. Apps install [`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
const csv = Csv.table({ columns: [{ header: "Number", key: "number" }, { header: "Total", key: "total" }], rows: invoices }, { bom: true });

const book = new Workbook({ creator: "Ledger" });
book.sheet("Invoices").columns([{ header: "Number", key: "number" }, { header: "Total", key: "total", format: "money" }]).rows(invoices);

return Response.download(book.toBuffer(), "invoices.xlsx");
```

- `Csv`: RFC 4180, a byte order mark for Excel, any delimiter, `parse()`; text that starts `=`, `+`, `-` or `@` gets a leading quote mark (CSV injection) unless you say not.
- `Workbook`: sheets, shared strings, numbers, dates, formulas, styles and number formats, widths, merged cells, a frozen heading, filters, printing.

See [CSV and Excel](../coven/README.md#csv-and-excel) for more.
