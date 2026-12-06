import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import type { Node, ParagraphNode, Run, TableCell, TextStyle } from "#internal/pdf";
import { BLACK, colourOf, edgesOf, NO_BORDER, pdfDate, pdfName, textString } from "#internal/pdf";
import { pageRuleOf, pageSizeOf, uriString } from "#internal/document";
import { fontFamiliesOf } from "#internal/html";
import type { PdfBoxOptions, PdfColumn, PdfFontSource, PdfHtmlOptions, PdfImageOptions, PdfMargin, PdfOptions, PdfPageText, PdfRun, PdfTableOptions, PdfTextOptions } from "#pdf";
import FontSet from "#pdf/FontSet";
import ImageFile from "#pdf/ImageFile";
import Layout from "#pdf/Layout";
import HtmlRenderer from "#pdf/HtmlRenderer";
import PdfWriter from "#pdf/PdfWriter";

// A PDF being built (H41): what's added — `heading()`, `text()`, `paragraph()`, `list()`, `table()`, `rule()`, `image()`, `box()`, `pageBreak()` — goes one under another, down
// the pages, and `toBuffer()` lays it out and writes the file. Each method gives the document back, to chain.
export default class PdfDocument {
  private options: PdfOptions;
  private readonly given: PdfOptions;
  private readonly fonts = new FontSet();
  private target: Node[] = [];
  private readonly root: Node[] = this.target;
  private images = 0;
  private headerSpec: PdfPageText | null = null;
  private footerSpec: PdfPageText | null = null;

  constructor(options: PdfOptions = {}) {
    this.options = options;
    this.given = options;
  }

  // Registers a TrueType family under a name documents can set text in (`font: "Noto Sans"`), each of up to four variants; `fallback: true` makes it the one for characters the
  // standard fonts lack (ɛ, ɔ, ŋ, other scripts). Only the glyphs a document uses go into it.
  registerFont(family: string, variants: { regular: PdfFontSource; bold?: PdfFontSource; italic?: PdfFontSource; boldItalic?: PdfFontSource }, options: { fallback?: boolean } = {}): this {
    this.fonts.register(family, variants, options);

    return this;
  }

  // A paragraph of text, a line break wherever there's a "\n" and spaces kept as they are; wrapped to the page's width.
  text(text: string, options: PdfTextOptions = {}): this {
    return this.paragraph([text], options);
  }

  // A paragraph of runs, each with a look of its own: `paragraph(["Total ", { text: "GHS 1,250.00", bold: true }])`.
  paragraph(runs: readonly PdfRun[], options: PdfTextOptions = {}): this {
    const base = this.style(options);
    const margin = edgesOf(options.margin ?? { bottom: base.size * 0.6 });

    this.target.push({
      kind: "paragraph",
      runs: runs.map(run => typeof run == "string" ? { text: run, style: base, link: options.link } : { text: run.text, style: this.style({ ...options, ...run }), link: run.link ?? options.link }),
      align: options.align ?? "left",
      lineHeight: options.lineHeight ?? this.options.lineHeight ?? 1.3,
      indent: options.indent ?? 0,
      preformatted: true,
      margin,
      breakBefore: false,
      keepWithNext: true,
    });

    return this;
  }

  // A heading, level 1 (the largest) to 6.
  heading(text: string, level = 1, options: PdfTextOptions = {}): this {
    const size = [22, 18, 15, 13, 11.5, 10.5][Math.min(6, Math.max(1, level)) - 1]!;

    return this.text(text, { size, bold: true, margin: { top: size * 0.6, bottom: size * 0.4 }, ...options });
  }

  // A list, bulleted or numbered (`ordered: true`, from `start`); each item text or runs.
  list(items: readonly (string | readonly PdfRun[])[], options: PdfTextOptions & { ordered?: boolean; start?: number } = {}): this {
    const style = this.style(options);
    const children: Node[] = items.map((item, index) => {
      const marker: Run = { text: options.ordered ? `${(options.start ?? 1) + index}.` : "•", style };
      const runs: Run[] = (typeof item == "string" ? [item] : item).map(run => typeof run == "string" ? { text: run, style, link: options.link } : { text: run.text, style: this.style({ ...options, ...run }), link: run.link ?? options.link });
      const paragraph: ParagraphNode = { kind: "paragraph", runs, align: options.align ?? "left", lineHeight: options.lineHeight ?? this.options.lineHeight ?? 1.3, indent: 0, preformatted: true, margin: edgesOf({ bottom: style.size * 0.3 }), breakBefore: false, keepWithNext: false };

      return { kind: "box", children: [paragraph], margin: edgesOf(0), padding: edgesOf({ left: 20 }), border: NO_BORDER, background: null, width: null, align: "left", marker, markerLineHeight: options.lineHeight ?? this.options.lineHeight ?? 1.3, breakBefore: false, breakAfter: false, avoidBreak: false };
    });

    this.target.push({ kind: "box", children, margin: edgesOf(options.margin ?? { bottom: style.size * 0.5 }), padding: edgesOf(0), border: NO_BORDER, background: null, width: null, align: "left", marker: null, breakBefore: false, breakAfter: false, avoidBreak: false });

    return this;
  }

  // A table, its heading row set again at the top of each page it runs onto.
  table<TRow>(table: PdfTableOptions<TRow>): this {
    const size = table.size ?? this.options.fontSize ?? 10;
    const padding = edgesOf(table.padding ?? { top: 4, right: 6, bottom: 4, left: 6 });
    const grid = table.grid === false ? null : colourOf(table.grid ?? "#c8c8c8");
    const headerFill = colourOf(table.headerFill ?? "#eeeeee");
    const zebra = table.zebra === true ? colourOf("#f7f7f7") : typeof table.zebra == "string" ? colourOf(table.zebra) : null;
    const base = this.style({ size });
    const lineHeight = this.options.lineHeight ?? 1.3;
    const cell = (text: string, column: PdfColumn<TRow>, style: TextStyle, background: TableCell["background"], numeric: boolean): TableCell => {
      const width = column.width === undefined ? null : typeof column.width == "number" ? { points: column.width } : /^\d+(\.\d+)?%$/.test(column.width) ? { fraction: parseFloat(column.width) / 100 } : null;
      const paragraph: ParagraphNode = {
        kind: "paragraph", runs: [{ text, style }], align: column.align == "centre" ? "centre" : column.align == "right" || (!column.align && numeric) ? "right" : "left", lineHeight,
        indent: 0, preformatted: true, margin: edgesOf(0), breakBefore: false, keepWithNext: false,
      };

      return { children: [paragraph], colspan: 1, padding, border: NO_BORDER, background, valign: "middle", width };
    };
    const rows: TableCell[][] = [];
    const header = table.header !== false;
    const items = [...table.rows];
    const values = items.map(row => table.columns.map(column => column.value ? column.value(row) : column.key === undefined ? undefined : (row as Record<string, unknown>)[column.key]));
    // A column of numbers is aligned right, heading and all.
    const numeric = table.columns.map((_, at) => values.length > 0 && values.every(row => row[at] === null || row[at] === undefined || typeof row[at] == "number" || typeof row[at] == "bigint") && values.some(row => row[at] !== null && row[at] !== undefined));

    if(header)
      rows.push(table.columns.map((column, at) => cell(column.header, column, { ...base, bold: true, colour: colourOf(table.headerColour ?? "#000000") ?? BLACK }, headerFill, numeric[at] ?? false)));

    items.forEach((row, index) => {
      rows.push(table.columns.map((column, at) => {
        const value = values[index]![at];
        const text = column.format ? column.format(value, row) : value === null || value === undefined ? "" : value instanceof Date ? value.toISOString().slice(0, 10) : String(value);

        return cell(text, column, base, zebra && index % 2 == 1 ? zebra : null, numeric[at] ?? false);
      }));
    });

    const width = table.width === undefined ? { fraction: 1 } : typeof table.width == "number" ? { points: table.width } : { fraction: parseFloat(table.width) / 100 };

    this.target.push({ kind: "table", rows, headerRows: header ? 1 : 0, width, margin: edgesOf(table.margin ?? { bottom: 10 }), grid: grid ? { width: 0.5, colour: grid } : null, align: "left" });

    return this;
  }

  // A horizontal line across the page.
  rule(options: { thickness?: number; colour?: string; margin?: PdfMargin } = {}): this {
    this.target.push({ kind: "rule", thickness: options.thickness ?? 0.75, colour: colourOf(options.colour ?? "#999999") ?? BLACK, margin: edgesOf(options.margin ?? { top: 6, bottom: 6 }) });

    return this;
  }

  // Empty space of this many points.
  space(points: number): this {
    this.target.push({ kind: "space", height: points });

    return this;
  }

  // Starts the next page.
  pageBreak(): this {
    this.target.push({ kind: "break" });

    return this;
  }

  // A picture, a JPEG or a PNG: its bytes or its path.
  image(source: Uint8Array | string, options: PdfImageOptions = {}): this {
    const image = ImageFile.read(typeof source == "string" ? readFileSync(source) : source, ++this.images);
    const natural = { width: image.width * 0.75, height: image.height * 0.75 };
    const width = options.width ?? (options.height ? options.height * image.width / image.height : natural.width);
    const height = options.height ?? (options.width ? options.width * image.height / image.width : natural.height);

    this.target.push({ kind: "image", image, width, height, align: options.align ?? "left", margin: edgesOf(options.margin ?? { bottom: 8 }) });

    return this;
  }

  // A box round what `build` adds: padding, a background, a border, a width of its own.
  box(options: PdfBoxOptions, build: (document: this) => void): this {
    const saved = this.target;
    const children: Node[] = [];
    const border = options.border ? { width: options.border.width, colour: colourOf(options.border.colour) ?? BLACK } : null;

    this.target = children;
    build(this);
    this.target = saved;
    this.target.push({
      kind: "box", children, margin: edgesOf(options.margin ?? { bottom: 8 }), padding: edgesOf(options.padding ?? 0),
      border: border ? { top: border, right: border, bottom: border, left: border } : NO_BORDER,
      background: colourOf(options.background), width: options.width ?? null, align: options.align ?? "left", marker: null, breakBefore: false, breakAfter: false, avoidBreak: false,
    });

    return this;
  }

  // HTML and CSS, laid out as part of the document, from here: its blocks, text, lists, tables, pictures and links in the fonts and colours it says. Which parts of HTML and CSS are read is
  // in the Coven README; what isn't is left out. On a document with nothing in it yet, the page's `@page` rule sets the paper and margins (unless the document was given them), and its
  // `<title>` the title.
  html(markup: string, options: PdfHtmlOptions = {}): this {
    const html = { ...options, font: options.font ?? this.options.font, colour: options.colour ?? this.options.colour, fontSize: options.fontSize ?? this.given.fontSize ?? 12 };
    const prepared = HtmlRenderer.prepare(markup, html);

    for(const [family, variants] of fontFamiliesOf(prepared.sheets.flatMap(sheet => sheet.fontFaces), html.resolveFont, FontSet.usable)) {
      if(!this.fonts.has(family))
        this.fonts.register(family, variants);
    }

    if(this.root.length == 0 && this.target === this.root) {
      const rule = pageRuleOf(prepared.page);

      this.options = {
        ...this.options,
        size: this.given.size ?? rule.size ?? this.options.size,
        orientation: this.given.orientation ?? rule.orientation ?? this.options.orientation,
        margin: this.given.margin ?? rule.margin ?? this.options.margin ?? 36,
        title: this.options.title ?? prepared.title ?? undefined,
      };
    }

    const [width] = pageSizeOf(this.options.size ?? "A4", this.options.orientation ?? "portrait");
    const margin = edgesOf(this.options.margin ?? 48);

    this.target.push(...HtmlRenderer.render(prepared, html, width - margin.left - margin.right, () => ++this.images));

    return this;
  }

  // Text at the top of every page; `{page}` and `{pages}` are the page's number and how many there are.
  header(spec: PdfPageText | string): this {
    this.headerSpec = typeof spec == "string" ? { text: spec } : spec;

    return this;
  }

  footer(spec: PdfPageText | string): this {
    this.footerSpec = typeof spec == "string" ? { text: spec } : spec;

    return this;
  }

  // The file's bytes.
  toBuffer(): Buffer {
    const [width, height] = pageSizeOf(this.options.size ?? "A4", this.options.orientation ?? "portrait");
    const margin = edgesOf(this.options.margin ?? 48);
    const layout = new Layout(this.fonts, { width, height, margin });

    layout.render(this.root);

    const pages = layout.pages;

    if(pages.length > 1 && pages.at(-1)!.text.length == 0 && pages.at(-1)!.front.length == 0 && pages.at(-1)!.back.length == 0)
      pages.pop();

    this.decorate(layout, width, height, margin);

    const writer = new PdfWriter();
    const catalog = writer.reserve();
    const tree = writer.reserve();
    const faceIds = new Map<object, number>();
    const imageIds = new Map<number, number>();
    const kids: number[] = [];

    for(const page of pages) {
      const content = writer.stream("", Buffer.from([...page.back, ...page.text, ...page.front].join("\n"), "latin1"));
      const fonts = [...page.faces].map(face => {
        if(!faceIds.has(face))
          faceIds.set(face, face.write(writer));

        return `${pdfName(face.key)} ${faceIds.get(face)} 0 R`;
      });
      const xobjects = [...page.images].map(image => {
        if(!imageIds.has(image.id)) {
          const mask = image.mask ? writer.stream(image.mask.entries, image.mask.data) : null;

          imageIds.set(image.id, writer.stream(`${image.entries}${mask ? ` /SMask ${mask} 0 R` : ""}`, image.data, image.compress));
        }

        return `/Im${image.id} ${imageIds.get(image.id)} 0 R`;
      });
      const annotations = page.links.map(link => writer.add(`<< /Type /Annot /Subtype /Link /Rect [${[link.x, link.y, link.x + link.width, link.y + link.height].map(value => Number(value.toFixed(2))).join(" ")}] /Border [0 0 0] /A << /S /URI /URI (${uriString(link.uri)}) >> >>`));
      const id = writer.add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${Number(width.toFixed(2))} ${Number(height.toFixed(2))}] /Resources << ${fonts.length ? `/Font << ${fonts.join(" ")} >>` : ""} ${xobjects.length ? `/XObject << ${xobjects.join(" ")} >>` : ""} >> /Contents ${content} 0 R${annotations.length ? ` /Annots [${annotations.map(each => `${each} 0 R`).join(" ")}]` : ""} >>`);

      kids.push(id);
    }

    writer.set(tree, `<< /Type /Pages /Kids [${kids.map(id => `${id} 0 R`).join(" ")}] /Count ${kids.length} >>`);
    writer.set(catalog, `<< /Type /Catalog /Pages ${tree} 0 R${this.options.title ? " /ViewerPreferences << /DisplayDocTitle true >>" : ""} >>`);

    const created = pdfDate(this.options.created ?? new Date());
    const info = writer.add(`<< ${this.options.title ? `/Title ${textString(this.options.title)} ` : ""}${this.options.author ? `/Author ${textString(this.options.author)} ` : ""}${this.options.subject ? `/Subject ${textString(this.options.subject)} ` : ""}${this.options.keywords?.length ? `/Keywords ${textString(this.options.keywords.join(", "))} ` : ""}/Creator ${textString(this.options.creator ?? "Coven")} /Producer ${textString("Coven")} /CreationDate (${created}) /ModDate (${created}) >>`);

    return writer.toBuffer(catalog, info);
  }

  // Writes the file.
  async save(path: string): Promise<void> {
    await writeFile(path, this.toBuffer());
  }

  // A run's look: the document's, then what the options say.
  private style(options: PdfTextOptions): TextStyle {
    return {
      families: [options.font ?? this.options.font ?? "Helvetica"],
      size: options.size ?? this.options.fontSize ?? 10,
      bold: options.bold ?? false,
      italic: options.italic ?? false,
      colour: colourOf(options.colour ?? this.options.colour ?? "#000000") ?? BLACK,
      underline: options.underline ?? (options.link !== undefined),
      strike: options.strike ?? false,
    };
  }

  // The header and footer, on each page now the pages are known.
  private decorate(layout: Layout, width: number, height: number, margin: ReturnType<typeof edgesOf>): void {
    const count = layout.pages.length;

    for(const [spec, where] of [[this.headerSpec, "top"], [this.footerSpec, "bottom"]] as const) {
      if(!spec)
        continue;

      layout.pages.forEach((_, page) => {
        const shown = typeof spec.text == "function" ? spec.text(page + 1, count) : spec.text.replace(/\{pages\}/g, String(count)).replace(/\{page\}/g, String(page + 1));
        const style = this.style({ size: spec.size ?? (this.options.fontSize ?? 10) - 1, colour: spec.colour ?? "#666666", font: spec.font });
        const node: ParagraphNode = { kind: "paragraph", runs: [{ text: shown, style }], align: spec.align ?? "centre", lineHeight: 1.2, indent: 0, preformatted: true, margin: edgesOf(0), breakBefore: false, keepWithNext: false };
        const line = layout.lines(node, width - margin.left - margin.right)[0];
        const top = where == "top" ? Math.max(8, (margin.top - (line?.height ?? 0)) / 2) : height - Math.max(8, (margin.bottom + (line?.height ?? 0)) / 2);

        layout.drawAt(page, node, margin.left, top, width - margin.left - margin.right);
      });
    }
  }
}
