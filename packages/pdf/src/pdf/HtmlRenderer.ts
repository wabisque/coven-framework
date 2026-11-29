import { readFileSync } from "node:fs";
import type { Computed, HtmlElement, HtmlOptions, PageRule } from "#internal/html";
import { lengthOf, markerText, USER_AGENT_CSS } from "#internal/html";
import type { BoxNode, Node, ParagraphNode, Run, TableCell, TextStyle } from "#internal/pdf";
import { BLACK, colourOf, NO_BORDER, NO_EDGES } from "#internal/pdf";
import Cascade from "#pdf/Cascade";
import HtmlParser from "#pdf/HtmlParser";
import ImageFile from "#pdf/ImageFile";
import StyleSheet from "#pdf/StyleSheet";

// HTML and CSS laid out as a PDF's content (H41): the page's markup read, its styles worked out as a browser does — what it says, `<style>`, `style=""`, the old presentational
// attributes, and a browser's own defaults — and turned into the same blocks the document builder makes: boxes with margins, padding, borders and backgrounds; paragraphs of runs in
// their own fonts, sizes, colours and decorations, links, images; lists with their markers; tables with their columns fitted, spans and heading rows; rules; page breaks.
//
// What it isn't is a browser. Not read: scripts, forms, `float`, `position`, `grid`, transforms, shadows, rounded corners, pseudo-elements (`::before`), `@font-face` (fonts are
// registered with the document), CSS variables and `calc()`. `display: flex` is a row of cells (a table), `inline-block` is inline text, `rowspan` is the spanned cell and empty
// ones under it. Pictures are `data:` addresses or what `resolveImage` gives; nothing is fetched. What isn't read is left out, not an error.
export default class HtmlRenderer {
  private readonly cascade: Cascade;
  private readonly styles = new Map<HtmlElement, Computed>();
  private readonly options: HtmlOptions;
  private readonly containerWidth: number;
  private readonly nextImageId: () => number;
  private readonly body: HtmlElement;

  private constructor(root: HtmlElement, sheets: StyleSheet[], options: HtmlOptions, containerWidth: number, nextImageId: () => number) {
    const agent = new StyleSheet(USER_AGENT_CSS);

    this.options = options;
    this.containerWidth = containerWidth;
    this.nextImageId = nextImageId;
    this.body = HtmlRenderer.find(root, "body") ?? HtmlRenderer.find(root, "html") ?? root;
    this.cascade = new Cascade(agent.rules, sheets.flatMap(sheet => sheet.rules), {
      size: options.fontSize ?? 12,
      families: [options.font ?? "Helvetica"],
      color: colourOf(options.colour ?? "#000000") ?? BLACK,
    }, containerWidth);
  }

  // The page's own settings, before it's laid out: its `@page` rule, and its title.
  static prepare(markup: string, options: HtmlOptions = {}): { root: HtmlElement; sheets: StyleSheet[]; page: PageRule; title: string | null } {
    const root = HtmlParser.parse(markup);
    const sheets: StyleSheet[] = [];
    const page: PageRule = {};
    let order = 0;
    const walk = (element: HtmlElement) => {
      if(element.tag == "style") {
        const sheet = new StyleSheet(element.children.map(child => child.type == "text" ? child.text : "").join(""), order);

        order = sheet.next;
        sheets.push(sheet);
        Object.assign(page, sheet.page);
      }

      for(const child of element.children)
        if(child.type == "element")
          walk(child);
    };

    walk(root);

    if(options.css) {
      const sheet = new StyleSheet(options.css, order);

      sheets.push(sheet);
      Object.assign(page, sheet.page);
    }

    const title = HtmlRenderer.find(root, "title")?.children.map(child => child.type == "text" ? child.text : "").join("").trim() || null;

    return { root, sheets, page, title };
  }

  // The nodes of a prepared page, over a content width in points; `nextImageId` numbers the pictures in the document.
  static render(prepared: { root: HtmlElement; sheets: StyleSheet[] }, options: HtmlOptions, containerWidth: number, nextImageId: () => number): Node[] {
    const renderer = new HtmlRenderer(prepared.root, prepared.sheets, options, containerWidth, nextImageId);

    const style = renderer.style(renderer.body);

    return [renderer.box(renderer.blocks(renderer.body, style, undefined), style, null)];
  }

  private static find(element: HtmlElement, tag: string): HtmlElement | null {
    for(const child of element.children) {
      if(child.type != "element")
        continue;

      if(child.tag == tag)
        return child;

      const inner = HtmlRenderer.find(child, tag);

      if(inner)
        return inner;
    }

    return null;
  }

  private style(element: HtmlElement): Computed {
    const known = this.styles.get(element);

    if(known)
      return known;

    const parent = element.parent && element.parent.tag != "#document" ? this.style(element.parent) : this.cascade.initial;
    const computed = element.tag == "#document" ? this.cascade.initial : this.cascade.style(element, parent);

    this.styles.set(element, computed);

    return computed;
  }

  // ---------- Blocks ----------

  // An element's children as blocks: the runs of text and inline elements gathered into paragraphs, the block elements each a box.
  private blocks(element: HtmlElement, style: Computed, link: string | undefined): Node[] {
    const out: Node[] = [];
    let runs: Run[] = [];
    const flush = () => {
      if(runs.length && (style.whiteSpace.startsWith("pre") || runs.some(run => run.image || run.text.trim() !== "" || run.text.includes("\u2028"))))
        out.push(this.paragraph(runs, style));

      runs = [];
    };
    let first = true;

    for(const child of element.children) {
      if(child.type == "text") {
        let text = child.text;

        if(first && style.whiteSpace.startsWith("pre") && text.startsWith("\n"))
          text = text.slice(1);

        runs.push(...this.textRuns(text, style, link));
        first = false;

        continue;
      }

      const computed = this.style(child);

      if(computed.display == "none")
        continue;

      first = false;

      if(this.isInline(child, computed)) {
        this.inline(child, computed, runs, link);

        continue;
      }

      flush();
      out.push(...this.block(child, computed, link));
    }

    flush();

    return out;
  }

  // Whether an element is part of a line of text: inline, or an inline-block with no block inside it.
  private isInline(element: HtmlElement, style: Computed): boolean {
    if(element.tag == "br" || element.tag == "img")
      return style.display != "block" && style.display != "list-item";

    if(style.display == "inline")
      return !this.hasBlock(element);

    return (style.display == "inline-block" || style.display == "inline-table") && !this.hasBlock(element);
  }

  private hasBlock(element: HtmlElement): boolean {
    return element.children.some(child => {
      if(child.type != "element")
        return false;

      const style = this.style(child);

      return style.display != "none" && (!(style.display == "inline" || style.display == "inline-block") || this.hasBlock(child));
    });
  }

  private paragraph(runs: readonly Run[], style: Computed): ParagraphNode {
    return {
      kind: "paragraph", runs, align: style.align, lineHeight: style.lineHeight, indent: style.textIndent, preformatted: style.whiteSpace.startsWith("pre"),
      margin: NO_EDGES, breakBefore: false, keepWithNext: false,
    };
  }

  private textStyle(style: Computed): TextStyle {
    return { families: style.families, size: style.size, bold: style.bold, italic: style.italic, colour: style.color, underline: style.underline, strike: style.strike };
  }

  private textRuns(text: string, style: Computed, link: string | undefined): Run[] {
    const shown = style.transform == "uppercase" ? text.toUpperCase() : style.transform == "lowercase" ? text.toLowerCase() : style.transform == "capitalize" ? text.replace(/(^|\s)(\S)/g, (_, space: string, letter: string) => space + letter.toUpperCase()) : text;

    return shown ? [{ text: shown, style: this.textStyle(style), link }] : [];
  }

  // An inline element's content, added to the line's runs: its text, its own inline children, a break, a picture, a link's address on all of it.
  private inline(element: HtmlElement, style: Computed, runs: Run[], link: string | undefined): void {
    if(element.tag == "br") {
      runs.push({ text: "\u2028", style: this.textStyle(style), link });

      return;
    }

    if(element.tag == "img") {
      const image = this.image(element, style);

      if(image)
        runs.push({ text: "", style: this.textStyle(style), link, image });
      else if(element.attrs.alt)
        runs.push(...this.textRuns(element.attrs.alt, style, link));

      return;
    }

    const href = element.tag == "a" ? element.attrs.href : undefined;
    const target = href && /^(https?:|mailto:|tel:)/i.test(href.trim()) ? href.trim() : link;

    for(const child of element.children) {
      if(child.type == "text") {
        runs.push(...this.textRuns(child.text, style, target));

        continue;
      }

      const computed = this.style(child);

      if(computed.display != "none")
        this.inline(child, computed, runs, target);
    }
  }

  // A picture: from a data: address or what the app's resolver gives, at the size the element says, or its own (a pixel is 3/4 of a point), within the page.
  private image(element: HtmlElement, style: Computed): { image: ReturnType<typeof ImageFile.read>; width: number; height: number } | null {
    const src = element.attrs.src?.trim();

    if(!src)
      return null;

    let bytes: Uint8Array | null = null;
    const data = /^data:image\/(?:png|jpe?g);base64,(.*)$/is.exec(src);

    try {
      if(data)
        bytes = Buffer.from(data[1]!, "base64");
      else {
        const given = this.options.resolveImage?.(src);

        bytes = typeof given == "string" ? readFileSync(given) : given ?? null;
      }

      if(!bytes)
        return null;

      const image = ImageFile.read(bytes, this.nextImageId());
      const wide = style.width && "points" in style.width ? style.width.points : style.width ? style.width.fraction * this.containerWidth : null;
      const tall = style.height;
      const natural = { width: image.width * 0.75, height: image.height * 0.75 };
      let width = wide ?? (tall ? tall * image.width / image.height : natural.width);
      let height = tall ?? (wide ? wide * image.height / image.width : natural.height);

      if(width > this.containerWidth) {
        height *= this.containerWidth / width;
        width = this.containerWidth;
      }

      return { image, width, height };
    } catch {
      return null;
    }
  }

  // A block element as nodes: a rule, a picture, a table, a flex row, or a box round its own children.
  private block(element: HtmlElement, style: Computed, link: string | undefined): Node[] {
    const margin = style.margin;

    if(element.tag == "hr") {
      const line = style.border.top ?? style.border.bottom;

      return [{ kind: "rule", thickness: line?.width ?? 0.75, colour: style.background ?? line?.colour ?? colourOf("#999999")!, margin }];
    }

    if(element.tag == "img") {
      const image = this.image(element, style);

      return image ? [{ kind: "image", image: image.image, width: image.width, height: image.height, align: style.marginAuto.left && style.marginAuto.right ? "centre" : style.marginAuto.left ? "right" : "left", margin }] : [];
    }

    if(element.tag == "table" || style.display == "table")
      return this.table(element, style);

    if(style.flexRow)
      return this.flex(element, style, link);

    const marker = style.display == "list-item" ? this.marker(element, style) : null;
    const href = element.tag == "a" ? element.attrs.href : undefined;
    const target = href && /^(https?:|mailto:|tel:)/i.test(href.trim()) ? href.trim() : link;

    return [this.box(this.blocks(element, style, target), style, marker)];
  }

  // A box with an element's margin, padding, border, background and size round children.
  private box(children: readonly Node[], style: Computed, marker: Run | null): BoxNode {
    return {
      kind: "box", children, margin: style.margin, padding: style.padding, border: style.border, background: style.background,
      width: style.width && "points" in style.width ? style.width.points : null, fraction: style.width && "fraction" in style.width ? style.width.fraction : null,
      maxWidth: style.maxWidth, height: style.height,
      align: style.marginAuto.left && style.marginAuto.right ? "centre" : style.marginAuto.left ? "right" : "left",
      marker, markerLineHeight: style.lineHeight, breakBefore: style.breakBefore, breakAfter: style.breakAfter, avoidBreak: style.avoidBreak,
    };
  }

  // A list item's marker, by its list: a number from `start` and what comes before it, or the list's bullet.
  private marker(element: HtmlElement, style: Computed): Run | null {
    const list = element.parent;
    const type = style.listStyle;

    if(type == "none")
      return null;

    let index = 1;

    if(list?.tag == "ol") {
      index = list.attrs.start ? parseInt(list.attrs.start, 10) || 1 : 1;

      for(const sibling of list.children) {
        if(sibling === element)
          break;

        if(sibling.type == "element" && sibling.tag == "li")
          index = sibling.attrs.value ? (parseInt(sibling.attrs.value, 10) || index) + 1 : index + 1;
      }

      if(element.attrs.value)
        index = parseInt(element.attrs.value, 10) || index;
    }

    const text = markerText(list?.tag == "ol" && type == "disc" ? "decimal" : type, index);

    return text ? { text, style: { ...this.textStyle(style), underline: false, strike: false } } : null;
  }

  // ---------- Tables ----------

  private table(element: HtmlElement, style: Computed): Node[] {
    const groups = (tag: string) => element.children.filter((child): child is HtmlElement => child.type == "element" && child.tag == tag);
    const direct = element.children.filter((child): child is HtmlElement => child.type == "element" && child.tag == "tr");
    const head = groups("thead").flatMap(group => group.children.filter((child): child is HtmlElement => child.type == "element" && child.tag == "tr"));
    const body = [...direct, ...groups("tbody").flatMap(group => group.children.filter((child): child is HtmlElement => child.type == "element" && child.tag == "tr"))];
    const foot = groups("tfoot").flatMap(group => group.children.filter((child): child is HtmlElement => child.type == "element" && child.tag == "tr"));
    const padding = element.attrs.cellpadding !== undefined ? (lengthOf(`${element.attrs.cellpadding}px`, 12, 12) ?? 0.75) : null;
    const rows: TableCell[][] = [];
    // How many more rows a cell from above spans, by column.
    const occupied: number[] = [];
    const captions = groups("caption").flatMap(caption => this.blocks(caption, this.style(caption), undefined));

    for(const row of [...head, ...body, ...foot]) {
      const rowStyle = this.style(row);
      const cells: TableCell[] = [];
      let column = 0;
      const empty = (): TableCell => ({ children: [], colspan: 1, padding: NO_EDGES, border: NO_BORDER, background: null, valign: "top", width: null });

      for(const cell of row.children) {
        if(cell.type != "element" || (cell.tag != "td" && cell.tag != "th"))
          continue;

        while((occupied[column] ?? 0) > 0) {
          occupied[column] = occupied[column]! - 1;
          cells.push(empty());
          column++;
        }

        const cellStyle = this.style(cell);
        const colspan = Math.max(1, parseInt(cell.attrs.colspan ?? "1", 10) || 1);
        const rowspan = Math.max(1, parseInt(cell.attrs.rowspan ?? "1", 10) || 1);
        const own = cellStyle.padding.top + cellStyle.padding.left;
        const useAttribute = padding !== null && Math.abs(own - 1.5) < 0.01;

        cells.push({
          children: this.blocks(cell, cellStyle, undefined),
          colspan,
          padding: useAttribute ? { top: padding, right: padding, bottom: padding, left: padding } : cellStyle.padding,
          border: cellStyle.border,
          background: cellStyle.background ?? rowStyle.background,
          valign: cellStyle.verticalAlign,
          width: cellStyle.width,
          height: cellStyle.height,
        });

        for(let spanned = 0; spanned < colspan; spanned++)
          occupied[column + spanned] = rowspan - 1;

        column += colspan;
      }

      while((occupied[column] ?? 0) > 0) {
        occupied[column] = occupied[column]! - 1;
        cells.push(empty());
        column++;
      }

      if(cells.length)
        rows.push(cells);
    }

    const grid = element.attrs.border && element.attrs.border != "0" ? { width: 0.75, colour: colourOf("#808080")! } : null;
    const wrapped = style.background !== null || style.border.top || style.border.right || style.border.bottom || style.border.left || style.padding.top || style.padding.left;
    const table: Node = {
      kind: "table", rows, headerRows: head.length, grid,
      width: style.width, margin: wrapped ? NO_EDGES : style.margin,
      align: style.marginAuto.left && style.marginAuto.right ? "centre" : style.marginAuto.left ? "right" : "left",
    };

    if(!wrapped)
      return [...captions, table];

    return [...captions, this.box([table], { ...style, width: null }, null)];
  }

  // A flex row as a row of cells, one for each child, over the whole width.
  private flex(element: HtmlElement, style: Computed, link: string | undefined): Node[] {
    const cells: TableCell[] = [];

    for(const child of element.children) {
      if(child.type == "text") {
        if(child.text.trim())
          cells.push({ children: [this.paragraph(this.textRuns(child.text, style, link), style)], colspan: 1, padding: NO_EDGES, border: NO_BORDER, background: null, valign: "top", width: null });

        continue;
      }

      const childStyle = this.style(child);

      if(childStyle.display == "none")
        continue;

      cells.push({ children: this.block(child, childStyle, link), colspan: 1, padding: NO_EDGES, border: NO_BORDER, background: null, valign: "top", width: childStyle.width });
    }

    if(!cells.length)
      return [];

    const row: Node = { kind: "table", rows: [cells], headerRows: 0, grid: null, width: { fraction: 1 }, margin: NO_EDGES, align: "left" };

    return [this.box([row], { ...style, width: style.width, display: "block" }, null)];
  }
}
