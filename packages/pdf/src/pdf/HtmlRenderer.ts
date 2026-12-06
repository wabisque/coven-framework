import { readFileSync } from "node:fs";
import type { Computed, HtmlElement, HtmlNode, HtmlOptions, PageRule } from "#internal/html";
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
// What it isn't is a browser. Not read: scripts, forms, `position`, transforms, shadows, rounded corners, pseudo-elements (`::before`), CSS variables and `calc()`. Flex rows, grids with
// `grid-template-columns` and floats are tables, a row each (H58): no `flex-wrap`, no text round a float. `@font-face` registers TrueType fonts the app's `resolveFont` or a `data:` address gives.
// `inline-block` is inline text, `rowspan` is the spanned cell and empty ones under it. Pictures are `data:` addresses or what `resolveImage` gives; nothing is fetched. What isn't read is left
// out, not an error.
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
    this.body = HtmlRenderer.find(root, "body") ?? HtmlRenderer.wrap(HtmlRenderer.find(root, "html") ?? root);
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

  // The `<body>` markup without one has, as a browser makes it: everything but the `<head>` moved into one, so the page's own rules for `body` reach it and its children inherit from it (not a browser's: it has no margin).
  private static wrap(holder: HtmlElement): HtmlElement {
    const body: HtmlElement = { type: "element", tag: "body", attrs: {}, children: [], parent: holder, synthetic: true };
    const kept = holder.children.filter(child => child.type == "element" && child.tag == "head");

    for(const child of holder.children)
      if(!kept.includes(child)) {
        child.parent = body;
        body.children.push(child);
      }

    holder.children.splice(0, holder.children.length, ...kept, body);

    return body;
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

    for(let index = 0; index < element.children.length; index++) {
      const child = element.children[index]!;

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

      if(computed.float != "none") {
        flush();

        const placed = this.floats(element, index, style, link);

        out.push(placed.node);
        index = placed.next - 1;

        continue;
      }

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

  // Floats (H58): the elements from `index` that are floated, and what follows them — the next block, or the run of text and inline elements up to the next block or float — as one row,
  // the left floats before it and the right floats after, each as wide as it is and what's beside them taking the rest. It isn't text running round them: what comes after that row
  // starts below the tallest of them, and the row stays whole on a page if it fits one.
  private floats(element: HtmlElement, index: number, style: Computed, link: string | undefined): { node: Node; next: number } {
    const children = element.children;
    const lefts: TableCell[] = [];
    const rights: TableCell[] = [];
    let at = index;

    for(; at < children.length; at++) {
      const child = children[at]!;

      if(child.type == "text" && child.text.trim() == "")
        continue;

      const own = child.type == "element" ? this.style(child) : null;

      if(!own || own.float == "none")
        break;

      if(own.display == "none")
        continue;

      const cell: TableCell = { children: this.block(child as HtmlElement, own, link), colspan: 1, padding: NO_EDGES, border: NO_BORDER, background: null, valign: "top", width: own.width && "fraction" in own.width ? own.width : null };

      if(own.float == "left")
        lefts.push(cell);
      else
        rights.unshift(cell);
    }

    const start = at;
    const inline = (child: HtmlNode) => child.type == "text" || (this.style(child).display != "none" && this.style(child).float == "none" && this.isInline(child, this.style(child)));

    if(at < children.length && !inline(children[at]!))
      at++;
    else
      while(at < children.length && (children[at]!.type == "text" || this.style(children[at] as HtmlElement).display == "none" || inline(children[at]!)))
        at++;

    const beside: HtmlElement = { type: "element", tag: "div", attrs: {}, children: children.slice(start, at), parent: element };
    const nodes = beside.children.some(child => child.type == "element" || (child.type == "text" && child.text.trim() != "")) ? this.blocks(beside, style, link) : [];
    const middle: TableCell[] = nodes.length ? [{ children: nodes, colspan: 1, padding: NO_EDGES, border: NO_BORDER, background: null, valign: "top", width: null, grow: 1, growFromZero: false }] : [this.spacer(null, 1)];

    return { node: { kind: "table", rows: [[...lefts, ...middle, ...rights]], headerRows: 0, grid: null, width: { fraction: 1 }, margin: NO_EDGES, align: "left", packed: true }, next: at };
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

    if(style.gridContainer)
      return this.grid(element, style, link);

    const marker = style.display == "list-item" ? this.marker(element, style) : null;

    return [this.box(this.blocks(element, style, this.target(element, link)), style, marker)];
  }

  // Where text inside an element links to: its own address if it's a link to somewhere a PDF can send you, otherwise where the text around it does.
  private target(element: HtmlElement, link: string | undefined): string | undefined {
    const href = element.tag == "a" ? element.attrs.href : undefined;

    return href && /^(https?:|mailto:|tel:)/i.test(href.trim()) ? href.trim() : link;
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

  // ---------- Flex rows and grids (H58) ----------

  // A flex row: a row of cells, one for each child, with the space between them a `gap` and the room over shared among those that grow — or, if none does, as `justify-content` says.
  private flex(element: HtmlElement, style: Computed, link: string | undefined): Node[] {
    const { arrange } = style;
    const children = arrange.reverse ? [...element.children].reverse() : element.children;
    const items: TableCell[] = [];

    for(const child of children) {
      const own = child.type == "element" ? this.style(child) : null;

      if(!this.shown(child, own))
        continue;

      items.push(this.item(child, own, style, link, 1, false));
    }

    if(!items.length)
      return [];

    const flipped = { start: "end", end: "start" } as const;
    const justify = arrange.reverse ? (flipped[arrange.justify as "start" | "end"] ?? arrange.justify) : arrange.justify;
    const grows = items.some(item => (item.grow ?? 0) > 0);
    const space = grows ? { lead: 0, between: 0, trail: 0 } : justify == "end" ? { lead: 1, between: 0, trail: 0 } : justify == "centre" ? { lead: 1, between: 0, trail: 1 } : justify == "between" ? { lead: 0, between: 1, trail: 0 } : justify == "around" ? { lead: 0.5, between: 1, trail: 0.5 } : justify == "evenly" ? { lead: 1, between: 1, trail: 1 } : { lead: 0, between: 0, trail: 0 };
    const cells: TableCell[] = [];

    if(space.lead)
      cells.push(this.spacer(null, space.lead));

    items.forEach((item, index) => {
      if(index && space.between)
        cells.push(this.spacer(null, space.between));

      if(index && arrange.columnGap)
        cells.push(this.spacer({ points: arrange.columnGap }, 0));

      cells.push(item);
    });

    if(space.trail)
      cells.push(this.spacer(null, space.trail));

    const row: Node = { kind: "table", rows: [cells], headerRows: 0, grid: null, width: { fraction: 1 }, margin: NO_EDGES, align: "left", packed: true };

    return [this.box([row], { ...style, display: "block" }, null)];
  }

  // A grid: `grid-template-columns` as the columns (a column between each for the `column-gap`), the children placed a row at a time, a `grid-column: span n` taking n tracks, and a row between
  // rows for the `row-gap`. A first row of no height says how wide each track is, which the cells below can't if they all span.
  private grid(element: HtmlElement, style: Computed, link: string | undefined): Node[] {
    const tracks = style.arrange.columns!;
    const gap = style.arrange.columnGap;
    const stride = gap > 0 ? 2 : 1;
    const columns = tracks.length * stride - (stride - 1);
    const rows: TableCell[][] = [];
    const head: TableCell[] = [];
    let current: TableCell[] = [];
    let used = 0;

    tracks.forEach((track, index) => {
      if(index && gap > 0)
        head.push(this.spacer({ points: gap }, 0));

      head.push({
        ...this.spacer(track.kind == "points" ? { points: track.points } : track.kind == "fraction" ? { fraction: track.fraction } : null, track.kind == "fr" ? track.weight : 0),
        growFromZero: true, height: 0,
      });
    });

    const finish = () => {
      if(current.length)
        rows.push(current);

      current = [];
      used = 0;
    };

    for(const child of element.children) {
      const own = child.type == "element" ? this.style(child) : null;

      if(!this.shown(child, own))
        continue;

      const span = Math.min(own?.arrange.span ?? 1, tracks.length);

      if(used + span > tracks.length)
        finish();

      if(used > 0 && gap > 0)
        current.push(this.spacer(null, 0));

      current.push(this.item(child, own, style, link, span * stride - (stride - 1), true));
      used += span;
    }

    finish();

    const body: TableCell[][] = [head];

    rows.forEach((row, index) => {
      if(index && style.arrange.rowGap > 0)
        body.push([{ ...this.spacer(null, 0), colspan: columns, height: style.arrange.rowGap }]);

      body.push(row);
    });

    const table: Node = { kind: "table", rows: body, headerRows: 0, grid: null, width: { fraction: 1 }, margin: NO_EDGES, align: "left", packed: !tracks.some(track => track.kind == "auto") };

    return [this.box([table], { ...style, display: "block" }, null)];
  }

  // Whether a child of a flex row or grid is there at all: not `display: none`, and not only whitespace.
  private shown(child: HtmlNode, style: Computed | null): boolean {
    return child.type == "text" ? child.text.trim() != "" : style!.display != "none";
  }

  // An empty cell for the space in a flex row or grid: a gap if it's given a width, or the room over, in a share of it.
  private spacer(width: TableCell["width"], grow: number): TableCell {
    return { children: [], colspan: 1, padding: NO_EDGES, border: NO_BORDER, background: null, valign: "top", width, grow, growFromZero: true };
  }

  // A child of a flex row or grid as a cell. One that stretches (the default) is the cell itself — its margin, border, padding and background are the cell's, so they fill the row's height
  // as a browser's do; one aligned to the start, middle or end keeps its own box, as tall as what's in it, placed in the cell.
  private item(child: HtmlNode, style: Computed | null, parent: Computed, link: string | undefined, colspan: number, inGrid: boolean): TableCell {
    if(child.type == "text" || !style)
      return { children: [this.paragraph(this.textRuns((child as { text: string }).text, parent, link), parent)], colspan, padding: NO_EDGES, border: NO_BORDER, background: null, valign: "top", width: null };

    const align = style.arrange.self ?? parent.arrange.items;
    const plain = child.tag != "img" && child.tag != "hr" && child.tag != "table" && style.display != "table" && !style.flexRow && !style.gridContainer;
    const stretch = plain && align == "stretch";
    const side = { stretch: "top", start: "top", centre: "middle", end: "bottom" } as const;
    const base = { colspan, valign: side[align], height: style.height, grow: inGrid ? 0 : style.arrange.grow, growFromZero: !inGrid && style.arrange.fromZero };
    const insets = style.margin.left + style.margin.right + style.padding.left + style.padding.right + (style.border.left?.width ?? 0) + (style.border.right?.width ?? 0);
    const asked = inGrid ? null : style.arrange.basis ?? style.width;
    const width = asked && "points" in asked ? { points: asked.points + insets } : asked;

    if(stretch)
      return { ...base, children: this.blocks(child, style, this.target(child, link)), padding: style.padding, border: style.border, background: style.background, margin: style.margin, width };

    return { ...base, children: this.block(child, style, link), padding: NO_EDGES, border: NO_BORDER, background: null, width };
  }
}
