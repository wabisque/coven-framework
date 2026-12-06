import type { BoxNode, Edges, Face, ImageData, ImageNode, LaidOutPage, Line, LineItem, Node, ParagraphNode, RuleNode, Run, Segment, TableCell, TableNode } from "#internal/pdf";
import { colourOperands, EPSILON, LINES, NO_EDGES, num, pdfName } from "#internal/pdf";
import type FontSet from "#pdf/FontSet";

// Lays a tree of paragraphs, boxes, tables, rules and images out on pages (H41), as a browser lays out a page for print: blocks one under another, each box's margins collapsing
// into its neighbours', text broken into lines, tables with their columns fitted and their heading rows set again on each page they run on, and a page break where a block
// doesn't fit — inside a paragraph between lines, inside a table between rows (inside a row too, if it's taller than a page).
export default class Layout {
  readonly pages: LaidOutPage[] = [];
  private readonly fonts: FontSet;
  private readonly pageWidth: number;
  private readonly pageHeight: number;
  private readonly margin: Edges;
  private index = -1;
  private y = 0;
  private carry = 0;
  private atTop = true;

  constructor(fonts: FontSet, size: { width: number; height: number; margin: Edges }) {
    this.fonts = fonts;
    this.pageWidth = size.width;
    this.pageHeight = size.height;
    this.margin = size.margin;
    this.newPage();
  }

  get contentWidth(): number {
    return this.pageWidth - this.margin.left - this.margin.right;
  }

  private get top(): number {
    return this.margin.top;
  }

  private get bottom(): number {
    return this.pageHeight - this.margin.bottom;
  }

  // Lays the nodes out from where the last left off, over the page's width between its margins.
  render(nodes: readonly Node[]): void {
    for(const node of nodes)
      this.block(node, this.margin.left, this.contentWidth);

    this.y += this.carry;
    this.carry = 0;
  }

  // Draws a paragraph at a place on a page, whatever's there: for headers and footers, once the pages are known.
  drawAt(page: number, node: ParagraphNode, x: number, top: number, width: number): void {
    const saved = this.index;

    this.index = page;

    let y = top;

    for(const line of this.lines(node, width)) {
      this.drawLine(line, x, y);
      y += line.height;
    }

    this.index = saved;
  }

  // How tall nodes are laid out over a width, if a page had no end.
  measure(nodes: readonly Node[], width: number): number {
    const scratch = new Layout(this.fonts, { width, height: 1e7, margin: { top: 0, right: 0, bottom: 0, left: 0 } });

    scratch.render(nodes);

    return scratch.y;
  }

  // ---------- Pages ----------

  private get page(): LaidOutPage {
    return this.pages[this.index]!;
  }

  newPage(): void {
    this.pages.push({ back: [], text: [], front: [], links: [], images: new Set(), faces: new Set() });
    this.index = this.pages.length - 1;
    this.y = this.top;
    this.carry = 0;
    this.atTop = true;
  }

  private fits(height: number): boolean {
    return this.y + height <= this.bottom + EPSILON;
  }

  // The gap above a block: the larger of its margin and the one the block before it left; none at the top of a page.
  private gap(margin: number): void {
    if(!this.atTop)
      this.y += Math.max(this.carry, margin);

    this.carry = 0;
  }

  // ---------- Blocks ----------

  private block(node: Node, x: number, width: number): void {
    switch(node.kind) {
      case "space":
        this.y += this.carry;
        this.carry = 0;

        if(this.y + node.height > this.bottom + EPSILON && !this.atTop)
          this.newPage();
        else
          this.y += node.height;

        return;
      case "break":
        if(!this.atTop)
          this.newPage();

        return;
      case "rule":
        return this.rule(node, x, width);
      case "image":
        return this.image(node, x, width);
      case "paragraph":
        return this.paragraph(node, x, width);
      case "box":
        return this.box(node, x, width, true);
      case "table":
        return this.table(node, x, width);
    }
  }

  private rule(node: RuleNode, x: number, width: number): void {
    this.gap(node.margin.top);

    if(!this.fits(node.thickness))
      this.newPage();

    this.fill("front", x + node.margin.left, this.y, width - node.margin.left - node.margin.right, node.thickness, node.colour);
    this.y += node.thickness;
    this.carry = node.margin.bottom;
    this.atTop = false;
  }

  private image(node: ImageNode, x: number, width: number): void {
    this.gap(node.margin.top);

    if(!this.fits(node.height) && !this.atTop)
      this.newPage();

    const room = width - node.margin.left - node.margin.right;
    const at = x + node.margin.left + (node.align == "centre" ? (room - node.width) / 2 : node.align == "right" ? room - node.width : 0);

    this.placeImage(node.image, at, this.y, node.width, node.height);
    this.y += node.height;
    this.carry = node.margin.bottom;
    this.atTop = false;
  }

  private paragraph(node: ParagraphNode, x: number, width: number): void {
    if(node.breakBefore && !this.atTop)
      this.newPage();

    this.gap(node.margin.top);

    const room = width - node.margin.left - node.margin.right;
    const lines = this.lines(node, room);

    for(const line of lines) {
      if(!this.fits(line.height) && !this.atTop)
        this.newPage();

      this.drawLine(line, x + node.margin.left, this.y);
      this.y += line.height;
      this.atTop = false;
    }

    this.carry = node.margin.bottom;
  }

  // A box: its margin, border and padding round its children, its background behind them — a piece of each on every page it runs onto.
  private box(node: BoxNode, x: number, width: number, decorate: boolean): void {
    if(node.breakBefore && !this.atTop)
      this.newPage();

    this.gap(node.margin.top);

    const room = width - node.margin.left - node.margin.right;
    const wanted = node.width ?? (node.fraction ? room * node.fraction : null);
    const outer = Math.min(wanted === null ? room : Math.min(wanted, room), node.maxWidth ?? Infinity);
    const left = x + node.margin.left + ((wanted === null && node.maxWidth == null) || node.align == "left" ? 0 : node.align == "centre" ? (room - outer) / 2 : room - outer);
    const insets = {
      top: (node.border.top?.width ?? 0) + node.padding.top,
      right: (node.border.right?.width ?? 0) + node.padding.right,
      bottom: (node.border.bottom?.width ?? 0) + node.padding.bottom,
      left: (node.border.left?.width ?? 0) + node.padding.left,
    };
    const inner = Math.max(1, outer - insets.left - insets.right);

    if(node.avoidBreak && !this.atTop) {
      const height = Math.max(node.height ?? 0, this.measure(node.children, inner) + insets.top + insets.bottom);

      if(!this.fits(height) && height <= this.bottom - this.top)
        this.newPage();
    }

    const startPage = this.index;
    const startY = this.y;
    const wasTop = this.atTop;

    this.y += insets.top;

    if(insets.top)
      this.atTop = false;

    this.carry = 0;

    const markerPage = this.index;
    const markerY = this.y;

    for(const child of node.children)
      this.block(child, left + insets.left, inner);

    if(node.marker && markerPage == this.index)
      this.drawMarker(node.marker, left + insets.left, markerY, node.markerLineHeight ?? 1.3);

    if(node.height && this.index == startPage)
      this.y = Math.min(this.bottom, Math.max(this.y, startY + node.height - insets.bottom));

    if(insets.bottom)
      this.y += this.carry;

    const innerCarry = insets.bottom ? 0 : this.carry;

    this.y += insets.bottom;

    if(!node.children.length && !insets.top && !insets.bottom)
      this.atTop = wasTop;

    if(decorate)
      this.decorate({ page: startPage, y: startY }, { page: this.index, y: this.y }, left, outer, node.background, node.border);

    this.carry = Math.max(innerCarry, node.margin.bottom);

    if(this.y > startY || this.index != startPage)
      this.atTop = false;

    if(node.breakAfter)
      this.newPage();
  }

  // A list item's marker: its text, to the left of the item's content, on the first line.
  private drawMarker(marker: Run, x: number, top: number, lineHeight: number): void {
    const paragraph: ParagraphNode = { kind: "paragraph", runs: [marker], align: "left", lineHeight, indent: 0, preformatted: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, breakBefore: false, keepWithNext: false };
    const [line] = this.lines(paragraph, 1000);

    if(line)
      this.drawLine(line, x - line.width - 4, top);
  }

  // Draws a box's background and borders as pieces, one on each page it spans.
  private decorate(from: { page: number; y: number }, to: { page: number; y: number }, x: number, width: number, background: BoxNode["background"], border: BoxNode["border"]): void {
    const saved = this.index;

    for(let page = from.page; page <= to.page; page++) {
      this.index = page;

      const top = page == from.page ? from.y : this.top;
      const bottom = page == to.page ? to.y : this.bottom;

      if(bottom - top <= 0)
        continue;

      if(background)
        this.fill("back", x, top, width, bottom - top, background);

      if(border.left)
        this.fill("front", x, top, border.left.width, bottom - top, border.left.colour);

      if(border.right)
        this.fill("front", x + width - border.right.width, top, border.right.width, bottom - top, border.right.colour);

      if(border.top && page == from.page)
        this.fill("front", x, top, width, border.top.width, border.top.colour);

      if(border.bottom && page == to.page)
        this.fill("front", x, bottom - border.bottom.width, width, border.bottom.width, border.bottom.colour);
    }

    this.index = saved;
  }

  // ---------- Tables ----------

  private table(node: TableNode, x: number, width: number): void {
    this.gap(node.margin.top);

    const room = width - node.margin.left - node.margin.right;
    const widths = this.columns(node, room);
    const total = widths.reduce((sum, each) => sum + each, 0);
    const left = x + node.margin.left + (node.align == "centre" ? (room - total) / 2 : node.align == "right" ? room - total : 0);
    const header = node.rows.slice(0, node.headerRows);

    node.rows.forEach((row, rowIndex) => {
      const height = this.rowHeight(row, widths);

      if(!this.fits(height) && !this.atTop && height <= this.bottom - this.top) {
        this.newPage();

        if(rowIndex >= node.headerRows)
          for(const repeated of header)
            this.row(repeated, left, widths, node, this.rowHeight(repeated, widths));
      }

      this.row(row, left, widths, node, height);
    });

    this.carry = node.margin.bottom;
  }

  // A row: its cells side by side from the same line, each laid out in its column; the row as tall as its tallest cell, on each page it runs onto.
  private row(cells: readonly TableCell[], left: number, widths: readonly number[], table: TableNode, height: number): void {
    const startPage = this.index;
    const startY = this.y;
    const fitsOnPage = startY + height <= this.bottom + EPSILON;
    let endPage = startPage;
    let endY = startY + (fitsOnPage ? height : 0);
    let column = 0;
    const placed: { x: number; width: number; cell: TableCell }[] = [];

    for(const cell of cells) {
      const span = Math.min(cell.colspan, widths.length - column);
      const cellWidth = widths.slice(column, column + span).reduce((sum, each) => sum + each, 0);
      const cellX = left + widths.slice(0, column).reduce((sum, each) => sum + each, 0);
      const insets = this.insets(cell);
      const content = this.measure(cell.children, Math.max(1, cellWidth - insets.left - insets.right));
      const shift = !fitsOnPage || cell.valign == "top" ? 0 : cell.valign == "middle" ? (height - insets.top - insets.bottom - content) / 2 : height - insets.top - insets.bottom - content;

      this.index = startPage;
      this.y = startY + insets.top + Math.max(0, shift);
      this.carry = 0;
      this.atTop = true;

      for(const child of cell.children)
        this.block(child, cellX + insets.left, Math.max(1, cellWidth - insets.left - insets.right));

      this.y += this.carry + insets.bottom;

      if(this.index > endPage || (this.index == endPage && this.y > endY)) {
        endPage = this.index;
        endY = this.y;
      }

      placed.push({ x: cellX, width: cellWidth, cell });
      column += span;
    }

    for(const { x, width, cell } of placed) {
      const margin = cell.margin ?? NO_EDGES;

      this.decorate({ page: startPage, y: startY + margin.top }, { page: endPage, y: endY - margin.bottom }, x + margin.left, Math.max(0, width - margin.left - margin.right), cell.background, cell.border);
    }

    if(table.grid)
      for(const { x, width } of placed)
        this.decorate({ page: startPage, y: startY }, { page: endPage, y: endY }, x, width, null, { top: table.grid, right: table.grid, bottom: table.grid, left: table.grid });

    this.index = endPage;
    this.y = endY;
    this.carry = 0;
    this.atTop = false;
  }

  // What a cell keeps its content in from: its margin, border and padding.
  private insets(cell: TableCell): Edges {
    return {
      top: (cell.margin?.top ?? 0) + cell.padding.top + (cell.border.top?.width ?? 0),
      right: (cell.margin?.right ?? 0) + cell.padding.right + (cell.border.right?.width ?? 0),
      bottom: (cell.margin?.bottom ?? 0) + cell.padding.bottom + (cell.border.bottom?.width ?? 0),
      left: (cell.margin?.left ?? 0) + cell.padding.left + (cell.border.left?.width ?? 0),
    };
  }

  private rowHeight(cells: readonly TableCell[], widths: readonly number[]): number {
    let column = 0;
    let height = 0;

    for(const cell of cells) {
      const span = Math.min(cell.colspan, widths.length - column);
      const cellWidth = widths.slice(column, column + span).reduce((sum, each) => sum + each, 0);
      const insets = this.insets(cell);

      height = Math.max(height, cell.height ?? 0, this.measure(cell.children, Math.max(1, cellWidth - insets.left - insets.right)) + insets.top + insets.bottom);
      column += span;
    }

    return height;
  }

  // The columns' widths: a column's own width if a cell gives one, the rest shared by what's in them — as wide as its widest content if the room allows, as narrow as its
  // longest word if it doesn't — and the table as wide as it asks, or as the room, or as its content wants.
  private columns(node: TableNode, room: number): number[] {
    const count = Math.max(1, ...node.rows.map(row => row.reduce((sum, cell) => sum + cell.colspan, 0)));
    const target = node.width === null ? room : "points" in node.width ? Math.min(node.width.points, room) : Math.min(node.width.fraction * room, room);
    const fixed = new Array<number | null>(count).fill(null);
    const minimum = new Array<number>(count).fill(0);
    const maximum = new Array<number>(count).fill(0);
    // A column's share of the room over (`flex-grow`, `fr`), and whether it starts from nothing rather than from what's in it.
    const grow = new Array<number>(count).fill(0);
    const fromZero = new Array<boolean>(count).fill(false);

    for(const row of node.rows) {
      let column = 0;

      for(const cell of row) {
        if(cell.colspan == 1) {
          if((cell.grow ?? 0) > grow[column]!) {
            grow[column] = cell.grow!;
            fromZero[column] = cell.growFromZero === true;
          }

          const given = cell.width === null ? null : "points" in cell.width ? cell.width.points : cell.width.fraction * target;
          const insets = this.insets(cell);
          const { min, max } = this.intrinsic(cell.children);

          if(given !== null)
            fixed[column] = Math.max(fixed[column] ?? 0, given);

          minimum[column] = Math.max(minimum[column]!, min + insets.left + insets.right);
          maximum[column] = Math.max(maximum[column]!, max + insets.left + insets.right);
        }

        column += cell.colspan;
      }
    }

    // A cell spanning columns asks the last of them for what the others don't give.
    for(const row of node.rows) {
      let column = 0;

      for(const cell of row) {
        if(cell.colspan > 1) {
          const last = Math.min(count - 1, column + cell.colspan - 1);
          const insets = this.insets(cell);
          const { min, max } = this.intrinsic(cell.children);
          const have = (indexes: number[]) => indexes.reduce((sum, index) => sum + index, 0);
          const spanned = Array.from({ length: last - column + 1 }, (_, offset) => column + offset);

          minimum[last] = Math.max(minimum[last]!, min + insets.left + insets.right - have(spanned.slice(0, -1).map(index => minimum[index]!)));
          maximum[last] = Math.max(maximum[last]!, max + insets.left + insets.right - have(spanned.slice(0, -1).map(index => maximum[index]!)));
        }

        column += cell.colspan;
      }
    }

    const widths = maximum.map((max, index) => fixed[index] ?? (grow[index]! > 0 && fromZero[index] ? 0 : max));
    const growing = grow.some(each => each > 0);
    const goal = growing ? target : node.width === null && !fixed.every(each => each !== null) ? Math.min(widths.reduce((sum, each) => sum + each, 0), target) : target;

    if(growing) {
      // The room over shared by weight among the columns that grow, none below its longest word: one that would come out narrower than that keeps that and the rest share again.
      const base = [...widths];
      const frozen = grow.map(each => !(each > 0));

      for(;;) {
        const free = goal - widths.reduce((sum, each, index) => sum + (frozen[index] ? each : base[index]!), 0);
        const weight = grow.reduce((sum, each, index) => sum + (frozen[index] ? 0 : each), 0);

        if(weight <= 0)
          break;

        const candidate = (index: number) => base[index]! + free * grow[index]! / weight;
        const low = grow.map((_, index) => index).filter(index => !frozen[index] && candidate(index) < minimum[index]! - EPSILON);

        if(!low.length) {
          grow.forEach((_, index) => { if(!frozen[index]) widths[index] = candidate(index); });

          break;
        }

        for(const index of low) {
          widths[index] = minimum[index]!;
          frozen[index] = true;
        }
      }
    }

    const wanted = widths.reduce((sum, each) => sum + each, 0);
    const explicit = !node.packed && !growing && (node.width !== null || fixed.some(each => each !== null));

    if(wanted > goal + EPSILON) {
      // Too wide: the columns that aren't fixed shrink toward their longest word, in proportion to how far they can.
      const slack = widths.map((each, index) => fixed[index] === null ? Math.max(0, each - minimum[index]!) : 0);
      const spare = slack.reduce((sum, each) => sum + each, 0);
      const need = wanted - goal;
      const scale = spare > 0 ? Math.min(1, need / spare) : 0;

      widths.forEach((each, index) => { widths[index] = each - slack[index]! * scale; });

      const still = widths.reduce((sum, each) => sum + each, 0) - goal;

      if(still > EPSILON)
        widths.forEach((each, index) => { widths[index] = each * (goal / (goal + still)); });
    } else if(explicit && wanted < goal - EPSILON) {
      // Room over: the columns that aren't fixed share it, by what they hold.
      const flexible = widths.map((_, index) => fixed[index] === null ? Math.max(1, maximum[index]!) : 0);
      const weight = flexible.reduce((sum, each) => sum + each, 0);

      if(weight > 0)
        widths.forEach((each, index) => { widths[index] = each + (goal - wanted) * flexible[index]! / weight; });
      else
        widths.forEach((each, index) => { widths[index] = each * goal / wanted; });
    }

    return widths;
  }

  // The narrowest nodes can be (their longest word) and the widest they want (everything on one line).
  private intrinsic(nodes: readonly Node[]): { min: number; max: number } {
    let min = 0;
    let max = 0;

    for(const node of nodes) {
      let own = { min: 0, max: 0 };

      if(node.kind == "paragraph") {
        const margin = node.margin.left + node.margin.right;
        const { shortest, longest } = this.extent(node);

        own = { min: shortest + margin, max: longest + margin + node.indent };
      } else if(node.kind == "box") {
        const inner = this.intrinsic(node.children);
        const extra = node.margin.left + node.margin.right + node.padding.left + node.padding.right + (node.border.left?.width ?? 0) + (node.border.right?.width ?? 0);

        own = node.width !== null ? { min: node.width + node.margin.left + node.margin.right, max: node.width + node.margin.left + node.margin.right } : { min: inner.min + extra, max: inner.max + extra };
      } else if(node.kind == "image")
        own = { min: node.width + node.margin.left + node.margin.right, max: node.width + node.margin.left + node.margin.right };
      else if(node.kind == "table") {
        const rows = node.rows.map(row => row.reduce((sum, cell) => {
          const inner = this.intrinsic(cell.children);
          const insets = this.insets(cell);

          return { min: sum.min + inner.min + insets.left + insets.right, max: sum.max + inner.max + insets.left + insets.right };
        }, { min: 0, max: 0 }));

        own = { min: Math.max(0, ...rows.map(row => row.min)), max: Math.max(0, ...rows.map(row => row.max)) };
      }

      min = Math.max(min, own.min);
      max = Math.max(max, own.max);
    }

    return { min, max };
  }

  // How wide a paragraph's longest word is, and how wide its longest line is if nothing wraps.
  private extent(node: ParagraphNode): { shortest: number; longest: number } {
    let shortest = 0;
    let longest = 0;
    let line = 0;

    for(const atom of this.atoms(node)) {
      if(atom.newline) {
        line = 0;

        continue;
      }

      line += atom.item.width;
      longest = Math.max(longest, line);

      if(!atom.space)
        shortest = Math.max(shortest, atom.item.width);
    }

    return { shortest, longest };
  }

  // ---------- Lines ----------

  // A paragraph broken into lines over a width: words fitted greedily, a word wider than the line broken where it must be, each line as tall as its tallest run, aligned.
  lines(node: ParagraphNode, width: number): readonly Line[] {
    const key = Math.round(width * 100) / 100;
    const cached = LINES.get(node)?.get(key);

    if(cached)
      return cached;

    const atoms = this.atoms(node);
    const lines: Line[] = [];
    let items: LineItem[] = [];
    let used = 0;
    let first = true;
    const limit = () => Math.max(1, width - (first ? node.indent : 0));
    const finish = (hard: boolean) => {
      while(items.length && items.at(-1)!.space) {
        used -= items.at(-1)!.width;
        items = items.slice(0, -1);
      }

      lines.push(this.line(node, items, used, limit(), first ? node.indent : 0, hard));
      items = [];
      used = 0;
      first = false;
    };

    for(const atom of atoms) {
      if(atom.newline) {
        finish(true);

        continue;
      }

      if(atom.space) {
        // A space at the start of a line, or after another, is no space, unless the text is preformatted.
        if(node.preformatted || (items.length && !items.at(-1)!.space)) {
          items.push(atom.item);
          used += atom.item.width;
        }

        continue;
      }

      let pieces = [atom.item];

      if(atom.item.width > limit() + EPSILON && !atom.item.image)
        pieces = this.split(atom.item, limit());

      for(const piece of pieces) {
        if(used + piece.width > limit() + EPSILON && items.some(item => !item.space))
          finish(false);

        items.push(piece);
        used += piece.width;
      }
    }

    if(items.length || !lines.length)
      finish(true);

    const result = lines;

    if(!LINES.has(node))
      LINES.set(node, new Map());

    LINES.get(node)!.set(key, result);

    return result;
  }

  // A line's items positioned: aligned in its width, its height and baseline from what's in it.
  private line(node: ParagraphNode, items: readonly LineItem[], used: number, available: number, indent: number, hard: boolean): Line {
    const strut = node.runs[0]?.style;
    let ascent = 0;
    let descent = 0;
    const measure = (style: LineItem["style"], face: Face | undefined) => {
      const height = style.size * node.lineHeight;
      const above = face ? face.ascent * style.size / 1000 : style.size * 0.9;
      const below = face ? face.descent * style.size / 1000 : style.size * 0.21;
      const lead = (height - above - below) / 2;

      ascent = Math.max(ascent, above + lead);
      descent = Math.max(descent, below + lead);
    };

    if(strut && !items.length)
      measure(strut, this.fonts.faces(strut.families, strut.bold, strut.italic)[0]);

    for(const item of items) {
      if(item.image) {
        ascent = Math.max(ascent, item.image.height);

        continue;
      }

      measure(item.style, item.segments[0]?.face ?? this.fonts.faces(item.style.families, item.style.bold, item.style.italic)[0]);
    }

    const spaces = items.filter(item => item.space).length;
    const leftover = Math.max(0, available - used);
    const justify = node.align == "justify" && !hard && spaces > 0;
    let x = indent + (node.align == "right" ? leftover : node.align == "centre" ? leftover / 2 : 0);
    const placed: LineItem[] = items.map(item => {
      const width = justify && item.space ? item.width + leftover / spaces : item.width;
      const moved: LineItem = { ...item, x, width };

      x += width;

      return moved;
    });

    return { width: used, height: ascent + descent, baseline: ascent, items: placed };
  }

  // A word wider than the line, cut into pieces that fit it.
  private split(item: LineItem, limit: number): LineItem[] {
    const pieces: LineItem[] = [];
    let segments: Segment[] = [];
    let width = 0;

    for(const segment of item.segments) {
      let text = "";
      let part = 0;

      for(const letter of segment.text) {
        const letterWidth = segment.face.width(letter.codePointAt(0) ?? 0) * item.style.size / 1000;

        if(width + part + letterWidth > limit && (text || segments.length || width)) {
          segments.push({ text, face: segment.face, width: part });
          pieces.push({ ...item, segments, width: width + part });
          segments = [];
          width = 0;
          text = "";
          part = 0;
        }

        text += letter;
        part += letterWidth;
      }

      if(text) {
        segments.push({ text, face: segment.face, width: part });
        width += part;
      }
    }

    if(segments.length)
      pieces.push({ ...item, segments, width });

    return pieces;
  }

  // A paragraph's runs as the units lines are made of: words, spaces, hard breaks, images.
  private atoms(node: ParagraphNode): { item: LineItem; space: boolean; newline: boolean }[] {
    const atoms: { item: LineItem; space: boolean; newline: boolean }[] = [];

    for(const run of node.runs) {
      const base = { x: 0, style: run.style, link: run.link };

      if(run.image) {
        atoms.push({ item: { ...base, segments: [], width: run.image.width, space: false, image: run.image }, space: false, newline: false });

        continue;
      }

      const faces = this.fonts.faces(run.style.families, run.style.bold, run.style.italic);

      // A U+2028 (what <br> is) is a line break wherever it is.
      run.text.split("\u2028").forEach((part, partIndex) => {
        if(partIndex > 0)
          atoms.push({ item: { ...base, segments: [], width: 0, space: false, image: undefined }, space: false, newline: true });

        const text = node.preformatted ? part.replace(/\r\n?/g, "\n").replace(/\t/g, "    ") : part.replace(/\s+/g, " ");
        const pattern = node.preformatted ? /(\n)|( +)|([^ \n]+)/g : /( )|([^ ]+)/g;

        for(const match of text.matchAll(pattern)) {
          const newline = node.preformatted && match[1] !== undefined;
          const space = node.preformatted ? match[2] !== undefined : match[1] !== undefined;
          const word = match[0];

          if(newline) {
            atoms.push({ item: { ...base, segments: [], width: 0, space: false, image: undefined }, space: false, newline: true });

            continue;
          }

          const segments = this.segments(word, faces, run.style.size);
          const width = segments.reduce((sum, segment) => sum + segment.width, 0);

          atoms.push({ item: { ...base, segments, width, space, image: undefined }, space, newline: false });
        }
      });
    }

    return atoms;
  }

  // Text cut where it changes face: each character in the first face that has it, a question mark for one none has.
  private segments(text: string, faces: readonly Face[], size: number): Segment[] {
    const segments: { text: string; face: Face }[] = [];

    for(const letter of text) {
      const codePoint = letter.codePointAt(0) ?? 63;
      const face = faces.find(each => each.has(codePoint));
      const used = face ?? faces[0]!;
      const shown = face ? letter : "?";

      if(segments.at(-1)?.face === used)
        segments.at(-1)!.text += shown;
      else
        segments.push({ text: shown, face: used });
    }

    return segments.map(segment => ({ ...segment, width: [...segment.text].reduce((sum, letter) => sum + segment.face.width(letter.codePointAt(0) ?? 0), 0) * size / 1000 }));
  }

  // ---------- Drawing ----------

  // A line's items drawn with its top at `top`.
  private drawLine(line: Line, x: number, top: number): void {
    const page = this.page;
    const baseline = top + line.baseline;
    let linkStart: { start: number; link: string; end: number; height: number } | null = null;

    for(const item of line.items) {
      if(item.image) {
        this.placeImage(item.image.image, x + item.x, baseline - item.image.height, item.image.width, item.image.height);
      } else if(!item.space) {
        let at = x + item.x;

        for(const segment of item.segments) {
          page.faces.add(segment.face);
          page.text.push(`BT ${pdfName(segment.face.key)} ${num(item.style.size)} Tf ${colourOperands(item.style.colour)} rg ${num(at)} ${num(this.pageHeight - baseline)} Td ${segment.face.encode(segment.text)} Tj ET`);
          at += segment.width;
        }
      }

      if(item.style.underline && !item.image)
        this.fill("front", x + item.x, baseline + item.style.size * 0.12, item.width, Math.max(0.5, item.style.size / 16), item.style.colour);

      if(item.style.strike && !item.image)
        this.fill("front", x + item.x, baseline - item.style.size * 0.3, item.width, Math.max(0.5, item.style.size / 16), item.style.colour);

      if(item.link && linkStart?.link == item.link)
        linkStart.end = x + item.x + item.width;
      else {
        if(linkStart)
          this.link(linkStart, top, line.height);

        linkStart = item.link ? { start: x + item.x, link: item.link, end: x + item.x + item.width, height: line.height } : null;
      }
    }

    if(linkStart)
      this.link(linkStart, top, line.height);
  }

  private link(span: { start: number; end: number; link: string }, top: number, height: number): void {
    this.page.links.push({ x: span.start, y: this.pageHeight - top - height, width: span.end - span.start, height, uri: span.link });
  }

  private placeImage(image: ImageData, x: number, top: number, width: number, height: number): void {
    this.page.images.add(image);
    this.page.text.push(`q ${num(width)} 0 0 ${num(height)} ${num(x)} ${num(this.pageHeight - top - height)} cm /Im${image.id} Do Q`);
  }

  // A filled rectangle, its top at `top` on the page, in a layer.
  private fill(layer: "back" | "front", x: number, top: number, width: number, height: number, colour: readonly [number, number, number]): void {
    if(width <= 0 || height <= 0)
      return;

    const operation = `${colourOperands(colour)} rg ${num(x)} ${num(this.pageHeight - top - height)} ${num(width)} ${num(height)} re f`;

    // A box's background is drawn once what's in it is laid out, so it goes behind: first in the layer, under the backgrounds of what's inside it.
    if(layer == "back")
      this.page.back.unshift(operation);
    else
      this.page.front.push(operation);
  }
}
