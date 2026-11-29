import type { CellInput, CellStyle, CellValue, ColumnsOptions, PrintOptions, RowRecord, SheetOptions, TableColumn } from "#spreadsheets";
import type StyleRegistry from "#spreadsheets/StyleRegistry";
import { addressParts, columnName, isStyledCell, mergedStyle, MOST_COLUMNS, MOST_ROWS, PAPER, rangeParts, serialOf, xmlText } from "#internal/spreadsheets";

// One sheet of a workbook (H41): rows added in order (`row()`, `rows()`), or cells set by their address (`set("B2", …)`), with its columns' headings, widths and
// formats (`columns()`), merged cells, a frozen heading, a filter, and how it prints. A workbook makes it (`workbook.sheet("Invoices")`).
export default class Worksheet {
  readonly name: string;
  private readonly options: SheetOptions;
  private readonly cells = new Map<number, Map<number, { value: CellValue; style: CellStyle | undefined }>>();
  private definitions: readonly TableColumn<never>[] = [];
  private readonly widths = new Map<number, number | "auto">();
  private readonly longest = new Map<number, number>();
  private readonly heights = new Map<number, number>();
  private readonly merges: string[] = [];
  private frozen: { rows: number; columns: number } | null = null;
  private filtered: string | null = null;
  private printing: PrintOptions | null = null;
  private nextRow = 1;

  constructor(name: string, options: SheetOptions = {}) {
    this.name = name;
    this.options = options;
  }

  // Says what the columns are: each one's heading, width (characters, or "auto" to fit what's in it, which a column with a heading is by default), number format and
  // style. A heading row is written at once, bold; rows given as records (`row({ number: "INV-1" })`) go to the column with that `key`.
  columns<TRow>(columns: readonly TableColumn<TRow>[], options: ColumnsOptions = {}): this {
    this.definitions = columns as readonly TableColumn<never>[];

    columns.forEach((column, index) => {
      if(column.width !== undefined || column.header)
        this.widths.set(index + 1, column.width ?? "auto");
    });

    if(columns.some(column => column.header)) {
      const headerRow = this.nextRow++;

      columns.forEach((column, index) => this.place(headerRow, index + 1, column.header, { bold: true, ...options.headerStyle }));

      if(options.freezeHeader !== false)
        this.frozen = { rows: headerRow, columns: 0 };

      if(options.filter)
        this.filtered = `A${headerRow}:${columnName(columns.length)}${headerRow}`;
    }

    return this;
  }

  // Adds a row after the last: values in column order, or a record by the columns' keys. `style` is for each of its cells; a cell's own, `{ value, style }`, wins.
  row(values: readonly CellInput[] | RowRecord, style?: CellStyle): this {
    const rowNumber = this.nextRow++;
    const given = Array.isArray(values) ? values as readonly CellInput[] : this.byKey(values as RowRecord);

    given.forEach((value, index) => {
      const column = this.definitions[index];
      const base = column ? mergedStyle(column.format ? { format: column.format } : undefined, column.style) : undefined;

      this.place(rowNumber, index + 1, value, mergedStyle(base, style));
    });

    return this;
  }

  rows(rows: Iterable<readonly CellInput[] | RowRecord>, style?: CellStyle): this {
    for(const values of rows)
      this.row(values, style);

    return this;
  }

  // Sets one cell by its address: `set("B2", 1250.5, { format: "money" })`. Rows added after it go below the lowest row used.
  set(address: string, value: CellInput, style?: CellStyle): this {
    const { column, row } = addressParts(address);

    this.place(row, column, value, style);
    this.nextRow = Math.max(this.nextRow, row + 1);

    return this;
  }

  // Merges cells into one, as `A1:D1`; the first one's value is the one shown.
  merge(range: string): this {
    rangeParts(range);
    this.merges.push(range.toUpperCase());

    return this;
  }

  // Keeps the first `rows` rows and `columns` columns on screen as the sheet scrolls.
  freeze(frozen: { rows?: number; columns?: number }): this {
    this.frozen = { rows: frozen.rows ?? 0, columns: frozen.columns ?? 0 };

    return this;
  }

  // A filter on the cells of a range, as `A1:F1`: the headings, with their drop-downs.
  filter(range: string): this {
    rangeParts(range);
    this.filtered = range.toUpperCase();

    return this;
  }

  // A column's width in characters: its letters (`"B"`) or its number.
  width(column: string | number, characters: number): this {
    this.widths.set(typeof column == "number" ? column : addressParts(`${column}1`).column, characters);

    return this;
  }

  // A row's height in points.
  height(row: number, points: number): this {
    this.heights.set(row, points);

    return this;
  }

  // How the sheet prints: portrait or landscape, fitted to one page wide, on which paper.
  print(options: PrintOptions): this {
    this.printing = options;

    return this;
  }

  // What Workbook.toBuffer() writes of the sheet: its XML, given the workbook's shared strings and styles.
  xml(strings: { index(text: string): number }, styles: StyleRegistry): string {
    const rowNumbers = [...this.cells.keys()].sort((a, b) => a - b);
    const lastRow = rowNumbers.at(-1) ?? 1;
    const lastColumn = Math.max(1, ...[...this.cells.values()].map(row => Math.max(0, ...row.keys())));
    const pane = this.frozen && (this.frozen.rows || this.frozen.columns) ? this.paneXml(this.frozen) : "";
    const view = `<sheetView workbookViewId="0"${this.options.gridlines === false ? ` showGridLines="0"` : ""}${this.options.zoom ? ` zoomScale="${this.options.zoom}"` : ""}>${pane}</sheetView>`;
    const columns = [...new Set([...this.widths.keys()])].sort((a, b) => a - b).map(index => {
      const given = this.widths.get(index);
      const width = given === "auto" || given === undefined ? Math.min(60, Math.max(8, (this.longest.get(index) ?? 0) + 2)) : given;

      return `<col min="${index}" max="${index}" width="${(width + 0.71).toFixed(2)}" customWidth="1"/>`;
    }).join("");
    const data = rowNumbers.map(number => {
      const height = this.heights.get(number);
      const cells = [...this.cells.get(number)?.entries() ?? []].sort(([a], [b]) => a - b).map(([column, cell]) => this.cellXml(`${columnName(column)}${number}`, cell.value, styles.index(cell.style), strings)).join("");

      return `<row r="${number}"${height ? ` ht="${height}" customHeight="1"` : ""}>${cells}</row>`;
    }).join("");
    const paper = this.printing?.paper ? PAPER[this.printing.paper] : undefined;
    const page = this.printing
      ? `<pageSetup${paper ? ` paperSize="${paper}"` : ""} orientation="${this.printing.orientation ?? "portrait"}"${this.printing.fitToWidth ? ` fitToWidth="1" fitToHeight="0"` : ""}/>`
      : "";

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + (this.options.tabColour || this.printing?.fitToWidth ? `<sheetPr>${this.options.tabColour ? `<tabColor rgb="${this.colourOf(this.options.tabColour)}"/>` : ""}${this.printing?.fitToWidth ? `<pageSetUpPr fitToPage="1"/>` : ""}</sheetPr>` : "")
      + `<dimension ref="A1:${columnName(lastColumn)}${lastRow}"/><sheetViews>${view}</sheetViews><sheetFormatPr defaultRowHeight="15"/>`
      + (columns ? `<cols>${columns}</cols>` : "")
      + `<sheetData>${data}</sheetData>`
      + (this.filtered ? `<autoFilter ref="${this.filtered}"/>` : "")
      + (this.merges.length ? `<mergeCells count="${this.merges.length}">${this.merges.map(range => `<mergeCell ref="${range}"/>`).join("")}</mergeCells>` : "")
      + `<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>${page}</worksheet>`;
  }

  // A record's values in the columns' order, by `key`.
  private byKey(record: RowRecord): CellInput[] {
    const values: CellInput[] = [];

    for(const [key, value] of Object.entries(record)) {
      const index = this.definitions.findIndex(column => column.key === key);

      if(index < 0)
        throw new Error(`The row has "${key}", which no column of "${this.name}" has as its key: ${this.definitions.map(column => column.key).filter(Boolean).join(", ") || "it has no columns with keys"}.`);

      values[index] = value;
    }

    return Array.from(values, value => value ?? null);
  }

  // Puts a value in a cell, a date with a format of its own if the style gives none; notes how wide its column must be.
  private place(row: number, column: number, input: CellInput, style: CellStyle | undefined) {
    if(row > MOST_ROWS || column > MOST_COLUMNS)
      throw new Error(`"${this.name}" is full: a sheet has ${MOST_ROWS.toLocaleString("en")} rows and ${MOST_COLUMNS.toLocaleString("en")} columns at most.`);

    const styled = isStyledCell(input);
    const value = styled ? input.value : input;
    let used = styled ? mergedStyle(style, input.style) : style;

    if(value instanceof Date && !used?.format)
      used = { ...used, format: value.getUTCHours() || value.getUTCMinutes() || value.getUTCSeconds() ? "datetime" : "date" };

    const cells = this.cells.get(row) ?? new Map();

    cells.set(column, { value, style: used });
    this.cells.set(row, cells);

    const length = typeof value == "string" ? Math.max(...value.split("\n").map(line => line.length)) : typeof value == "number" ? String(value).length + 2 : value instanceof Date ? 16 : 0;

    this.longest.set(column, Math.max(this.longest.get(column) ?? 0, length));
  }

  private cellXml(reference: string, value: CellValue, style: number, strings: { index(text: string): number }): string {
    const attributes = `r="${reference}"${style ? ` s="${style}"` : ""}`;

    if(value === null || value === undefined)
      return style ? `<c ${attributes}/>` : "";

    if(typeof value == "string") {
      if(value.length > 32_767)
        throw new Error(`${this.name}!${reference} holds ${value.length.toLocaleString("en")} characters; a cell holds 32,767 at most.`);

      return `<c ${attributes} t="s"><v>${strings.index(value)}</v></c>`;
    }

    if(typeof value == "bigint")
      return Number.isSafeInteger(Number(value)) ? `<c ${attributes}><v>${value}</v></c>` : `<c ${attributes} t="s"><v>${strings.index(String(value))}</v></c>`;

    if(typeof value == "number") {
      if(!Number.isFinite(value))
        throw new Error(`${this.name}!${reference} is ${value}, which isn't a number Excel can hold.`);

      return `<c ${attributes}><v>${value}</v></c>`;
    }

    if(typeof value == "boolean")
      return `<c ${attributes} t="b"><v>${value ? 1 : 0}</v></c>`;

    if(value instanceof Date) {
      if(Number.isNaN(value.getTime()) || value.getUTCFullYear() < 1900)
        throw new Error(`${this.name}!${reference} is a date Excel can't hold: from 1900 on.`);

      return `<c ${attributes}><v>${serialOf(value)}</v></c>`;
    }

    const { formula, result } = value;
    const shown = result === undefined ? "" : typeof result == "string" ? `<v>${xmlText(result)}</v>` : `<v>${typeof result == "boolean" ? (result ? 1 : 0) : result}</v>`;
    const kind = typeof result == "string" ? ` t="str"` : typeof result == "boolean" ? ` t="b"` : "";

    return `<c ${attributes}${kind}><f>${xmlText(formula.replace(/^=/, ""))}</f>${shown}</c>`;
  }

  private paneXml(frozen: { rows: number; columns: number }): string {
    const corner = `${columnName(frozen.columns + 1)}${frozen.rows + 1}`;
    const active = frozen.rows && frozen.columns ? "bottomRight" : frozen.rows ? "bottomLeft" : "topRight";

    return `<pane${frozen.columns ? ` xSplit="${frozen.columns}"` : ""}${frozen.rows ? ` ySplit="${frozen.rows}"` : ""} topLeftCell="${corner}" activePane="${active}" state="frozen"/><selection pane="${active}"/>`;
  }

  private colourOf(colour: string): string {
    const hex = colour.replace(/^#/, "").toUpperCase();

    if(!/^[0-9A-F]{6}$/.test(hex))
      throw new Error(`"${colour}" isn't a colour: six hexadecimal digits, as 1F4E79 or #1F4E79.`);

    return `FF${hex}`;
  }
}
