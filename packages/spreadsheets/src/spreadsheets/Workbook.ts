import { writeFile } from "node:fs/promises";
import type { CellInput, ColumnsOptions, SheetOptions, TableColumn, WorkbookProperties } from "#spreadsheets";
import StyleRegistry from "#spreadsheets/StyleRegistry";
import Worksheet from "#spreadsheets/Worksheet";
import Zip from "#spreadsheets/Zip";
import { xmlText } from "#internal/spreadsheets";

// An Excel workbook, an .xlsx (H41): sheets of cells, with their styles and number formats, written as the zipped XML Excel, Numbers, LibreOffice and Google Sheets
// read — by Coven itself, with nothing installed.
//
//   const book = new Workbook({ creator: "Ledger" });
//   book.sheet("Invoices")
//     .columns([{ header: "Number", key: "number" }, { header: "Total", key: "total", format: "money" }])
//     .row({ number: "INV-0001", total: 1250.5 });
//   return Response.download(book.toBuffer(), "invoices.xlsx");
//
// `Workbook.table(rows, columns)` is the same for a table: a sheet whose columns say where each value comes from.
export default class Workbook {
  private readonly properties: WorkbookProperties;
  private readonly sheets: Worksheet[] = [];

  constructor(properties: WorkbookProperties = {}) {
    this.properties = properties;
  }

  // A workbook with one sheet holding a table: the columns' headings, then a row for each of `rows`, each column's value its `key` of the row or its `value(row)`.
  static table<TRow>(rows: Iterable<TRow>, columns: readonly TableColumn<TRow>[], options: { sheet?: string; properties?: WorkbookProperties; columns?: ColumnsOptions; sheetOptions?: SheetOptions } = {}): Workbook {
    const book = new Workbook(options.properties);
    const sheet = book.sheet(options.sheet ?? "Sheet1", options.sheetOptions).columns(columns, options.columns);

    for(const row of rows)
      sheet.row(columns.map((column): CellInput => column.value ? column.value(row) : column.key === undefined ? null : (row as Record<string, CellInput>)[column.key]));

    return book;
  }

  // Adds a sheet. Its name is up to 31 characters, none of `: \ / ? * [ ]`, and not one another sheet has (whatever the case).
  sheet(name: string, options: SheetOptions = {}): Worksheet {
    if(!name || name.length > 31 || /[:\\/?*[\]]/.test(name) || name.startsWith("'") || name.endsWith("'"))
      throw new Error(`"${name}" can't name a sheet: it's 1 to 31 characters, none of : \\ / ? * [ ], and doesn't start or end with an apostrophe.`);

    if(this.sheets.some(sheet => sheet.name.toLowerCase() == name.toLowerCase()))
      throw new Error(`The workbook has a sheet named "${name}" already.`);

    const sheet = new Worksheet(name, options);

    this.sheets.push(sheet);

    return sheet;
  }

  // The .xlsx file's bytes.
  toBuffer(): Buffer {
    if(!this.sheets.length)
      this.sheet("Sheet1");

    const styles = new StyleRegistry();
    const strings: string[] = [];
    const indexes = new Map<string, number>();
    const shared = {
      index(text: string) {
        const known = indexes.get(text);

        if(known !== undefined)
          return known;

        strings.push(text);
        indexes.set(text, strings.length - 1);

        return strings.length - 1;
      },
    };
    const sheetFiles = this.sheets.map(sheet => sheet.xml(shared, styles));
    const created = (this.properties.created ?? new Date()).toISOString().replace(/\.\d+Z$/, "Z");
    const declaration = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
    const relationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const count = this.sheets.length;
    const text = (value: string) => `<t${/^\s|\s$|\n/.test(value) ? ` xml:space="preserve"` : ""}>${xmlText(value)}</t>`;

    return Zip.build([
      { name: "[Content_Types].xml", data: `${declaration}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${this.sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
      { name: "_rels/.rels", data: `${declaration}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relationships}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${relationships}/extended-properties" Target="docProps/app.xml"/></Relationships>` },
      { name: "docProps/core.xml", data: `${declaration}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">${this.properties.title ? `<dc:title>${xmlText(this.properties.title)}</dc:title>` : ""}${this.properties.subject ? `<dc:subject>${xmlText(this.properties.subject)}</dc:subject>` : ""}<dc:creator>${xmlText(this.properties.creator ?? "Coven")}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${created}</dcterms:created></cp:coreProperties>` },
      { name: "docProps/app.xml", data: `${declaration}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Coven</Application>${this.properties.company ? `<Company>${xmlText(this.properties.company)}</Company>` : ""}</Properties>` },
      { name: "xl/workbook.xml", data: `${declaration}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${relationships}"><bookViews><workbookView/></bookViews><sheets>${this.sheets.map((sheet, index) => `<sheet name="${xmlText(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets></workbook>` },
      { name: "xl/_rels/workbook.xml.rels", data: `${declaration}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${this.sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${relationships}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join("")}<Relationship Id="rId${count + 1}" Type="${relationships}/styles" Target="styles.xml"/><Relationship Id="rId${count + 2}" Type="${relationships}/sharedStrings" Target="sharedStrings.xml"/></Relationships>` },
      { name: "xl/styles.xml", data: styles.xml() },
      { name: "xl/sharedStrings.xml", data: `${declaration}<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${strings.length}">${strings.map(value => `<si>${text(value)}</si>`).join("")}</sst>` },
      ...sheetFiles.map((data, index) => ({ name: `xl/worksheets/sheet${index + 1}.xml`, data })),
    ], this.properties.created);
  }

  // Writes the file.
  async save(path: string): Promise<void> {
    await writeFile(path, this.toBuffer());
  }
}
