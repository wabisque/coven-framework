import type { Colour } from "#internal/pdf";
import { colourOf } from "#internal/pdf";
import type { Arrange, Computed, CssBorder, Declaration, Entry, GridTrack, HtmlElement, Rule } from "#internal/html";
import { FONT_SIZES, lengthOf, SIDES } from "#internal/html";
import StyleSheet from "#pdf/StyleSheet";

// The cascade (H41), as a browser's: for an element, the declarations of every rule that matches it, and its `style` attribute, put in order — important ones last, then
// the page's own over the browser's, then the more specific selector, then the later — the winning value of each property worked out, shorthands (`margin`, `border`, `font`,
// `background`) taken apart, what's inherited taken from the parent, and lengths made points, `em` against the element's own font size.
export default class Cascade {
  private readonly rules: { rule: Rule; origin: number }[];
  private readonly root: Computed;
  private readonly containerWidth: number;

  // `agent` is the browser's rules, `author` the page's; `base` what text starts as; `containerWidth` what a percentage of a margin is of, in points.
  constructor(agent: readonly Rule[], author: readonly Rule[], base: { size: number; families: readonly string[]; color: Colour }, containerWidth: number) {
    this.rules = [...agent.map(rule => ({ rule, origin: 0 })), ...author.map(rule => ({ rule, origin: 2 }))];
    this.containerWidth = containerWidth;
    this.root = {
      display: "inline", color: base.color, background: null, families: base.families, size: base.size, bold: false, italic: false, underline: false, strike: false, lineHeight: 1.2,
      align: "left", textIndent: 0, whiteSpace: "normal", transform: "none", listStyle: "disc",
      margin: { top: 0, right: 0, bottom: 0, left: 0 }, marginAuto: { left: false, right: false }, padding: { top: 0, right: 0, bottom: 0, left: 0 },
      border: { top: null, right: null, bottom: null, left: null }, width: null, maxWidth: null, height: null, collapse: false, verticalAlign: "middle",
      breakBefore: false, breakAfter: false, avoidBreak: false, flexRow: false, gridContainer: false, float: "none",
      arrange: { reverse: false, justify: "start", items: "stretch", self: null, rowGap: 0, columnGap: 0, grow: 0, fromZero: false, basis: null, columns: null, span: 1 },
    };
  }

  // What the document starts from: its text's own style.
  get initial(): Computed {
    return this.root;
  }

  // An element's computed style, given its parent's.
  style(element: HtmlElement, parent: Computed): Computed {
    const entries: Entry[] = [];

    for(const { rule, origin } of this.rules)
      if((origin > 0 || !element.synthetic) && StyleSheet.matches(element, rule.selector))
        for(const declaration of rule.declarations)
          entries.push({ ...declaration, origin, specificity: rule.selector.specificity, order: rule.order });

    for(const declaration of this.presentational(element))
      entries.push({ ...declaration, origin: 1, specificity: 0, order: 0 });

    if(element.attrs.style)
      for(const declaration of StyleSheet.declarations(element.attrs.style))
        entries.push({ ...declaration, origin: 3, specificity: 0, order: 0 });

    entries.sort((a, b) => Number(a.important) - Number(b.important) || a.origin - b.origin || a.specificity - b.specificity || a.order - b.order);

    const values = new Map<string, string>();

    for(const entry of entries)
      for(const [name, value] of Cascade.expand(entry.name, entry.value))
        values.set(name, value);

    return this.compute(values, parent);
  }

  // The old presentational attributes: align, bgcolor, width, height, valign, border, and <font>'s.
  private presentational(element: HtmlElement): Declaration[] {
    const { tag, attrs } = element;
    const out: Declaration[] = [];
    const add = (name: string, value: string) => out.push({ name, value, important: false });
    const size = (value: string) => /^\d+(\.\d+)?$/.test(value) ? `${value}px` : value;

    if(attrs.align && ["div", "p", "h1", "h2", "h3", "h4", "h5", "h6", "td", "th", "tr", "tbody", "thead", "caption", "center"].includes(tag))
      add("text-align", attrs.align);

    if(attrs.align && tag == "table") {
      if(attrs.align == "center") { add("margin-left", "auto"); add("margin-right", "auto"); } else if(attrs.align == "right") add("margin-left", "auto");
    }

    if(attrs.valign)
      add("vertical-align", attrs.valign);

    if(attrs.bgcolor)
      add("background-color", attrs.bgcolor);

    if(attrs.width && ["table", "td", "th", "img", "col"].includes(tag))
      add("width", size(attrs.width));

    if(attrs.height && ["td", "th", "img"].includes(tag))
      add("height", size(attrs.height));

    if((tag == "ol" || tag == "ul" || tag == "li") && attrs.type) {
      const kinds: Record<string, string> = { "1": "decimal", a: "lower-alpha", A: "upper-alpha", i: "lower-roman", I: "upper-roman", disc: "disc", circle: "circle", square: "square" };

      if(kinds[attrs.type])
        add("list-style-type", kinds[attrs.type]!);
    }

    if(tag == "table" && attrs.border && attrs.border != "0")
      add("border", `${size(attrs.border)} solid #808080`);

    if(tag == "font") {
      if(attrs.color)
        add("color", attrs.color);

      if(attrs.face)
        add("font-family", attrs.face);

      if(attrs.size) {
        const levels = ["x-small", "small", "medium", "large", "x-large", "xx-large", "xxx-large"];
        const level = /^[+-]/.test(attrs.size) ? 3 + parseInt(attrs.size, 10) : parseInt(attrs.size, 10) - 1;

        add("font-size", levels[Math.min(6, Math.max(0, level))] ?? "medium");
      }
    }

    return out;
  }

  // A shorthand as the longhands it sets; any other property as it is.
  private static expand(name: string, value: string): [string, string][] {
    const parts = (text: string) => text.trim().split(/\s+(?![^(]*\))/);
    const four = (values: readonly string[]): [string, string, string, string] => {
      const [a = "", b = a, c = a, d = b] = values;

      return [a, b, c, d];
    };

    if(name == "margin" || name == "padding") {
      const [top, right, bottom, left] = four(parts(value));

      return [[`${name}-top`, top], [`${name}-right`, right], [`${name}-bottom`, bottom], [`${name}-left`, left]];
    }

    if(name == "border-width" || name == "border-style" || name == "border-color") {
      const [top, right, bottom, left] = four(parts(value));
      const kind = name.slice(7);

      return [[`border-top-${kind}`, top], [`border-right-${kind}`, right], [`border-bottom-${kind}`, bottom], [`border-left-${kind}`, left]];
    }

    const side = /^border(?:-(top|right|bottom|left))?$/.exec(name);

    if(side) {
      const sides = side[1] ? [side[1]] : [...SIDES];
      const out: [string, string][] = [];
      const tokens = value.trim() == "none" || value.trim() == "0" ? ["none"] : parts(value);
      const style = tokens.find(token => /^(none|hidden|solid|dashed|dotted|double|groove|ridge|inset|outset)$/i.test(token));
      const width = tokens.find(token => /^(thin|medium|thick)$/i.test(token) || /^[\d.]+(px|pt|em|rem|mm|cm|in)?$/i.test(token));
      const colour = tokens.find(token => token != style && token != width);

      for(const each of sides) {
        out.push([`border-${each}-style`, style ?? (width && width != "0" ? "solid" : "none")]);

        if(width)
          out.push([`border-${each}-width`, width]);

        if(colour)
          out.push([`border-${each}-color`, colour]);
      }

      return out;
    }

    if(name == "background") {
      const colour = parts(value).find(token => colourOf(token) !== null || token == "transparent" || token == "none");

      return colour ? [["background-color", colour == "none" ? "transparent" : colour]] : [];
    }

    if(name == "font") {
      const out: [string, string][] = [];
      const match = /^((?:(?:italic|oblique|normal|bold|bolder|lighter|\d{3}|small-caps)\s+)*)([\w.%-]+)(?:\s*\/\s*([\w.%-]+))?\s+(.+)$/i.exec(value.trim());

      if(match) {
        const lead = match[1]!;

        out.push(["font-style", /italic|oblique/i.test(lead) ? "italic" : "normal"], ["font-weight", /bold|bolder|[6-9]00/i.test(lead) ? "bold" : "normal"], ["font-size", match[2]!], ["font-family", match[4]!]);

        if(match[3])
          out.push(["line-height", match[3]]);
      }

      return out;
    }

    if(name == "list-style")
      return [["list-style-type", parts(value).find(token => /^(disc|circle|square|decimal|lower-alpha|upper-alpha|lower-roman|upper-roman|none|decimal-leading-zero|lower-latin|upper-latin)$/i.test(token)) ?? "disc"]];

    if(name == "gap" || name == "grid-gap") {
      const [row = "0", column = row] = parts(value);

      return [["row-gap", row], ["column-gap", column]];
    }

    if(name == "grid-row-gap")
      return [["row-gap", value]];

    if(name == "grid-column-gap")
      return [["column-gap", value]];

    if(name == "flex") {
      const [first = "", second, third] = parts(value.toLowerCase());
      const number = (text: string | undefined) => text !== undefined && /^[\d.]+$/.test(text);

      if(first == "none" || first == "initial")
        return [["flex-grow", "0"], ["flex-basis", "auto"]];

      if(first == "auto")
        return [["flex-grow", "1"], ["flex-basis", "auto"]];

      if(!number(first))
        return [["flex-grow", "1"], ["flex-basis", first]];

      return [["flex-grow", first], ["flex-basis", third ?? (second !== undefined && !number(second) ? second : "0%")]];
    }

    if(name == "flex-flow")
      return [["flex-direction", parts(value.toLowerCase()).find(token => /^(row|row-reverse|column|column-reverse)$/.test(token)) ?? "row"]];

    if(name == "place-items")
      return [["align-items", parts(value)[0] ?? "stretch"]];

    if(name == "grid-column") {
      const span = /span\s+(\d+)/i.exec(value) ?? null;
      const range = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(value);

      return [["grid-column-span", span ? span[1]! : range ? String(Math.max(1, parseInt(range[2]!, 10) - parseInt(range[1]!, 10))) : "1"]];
    }

    if(name == "page-break-before" || name == "break-before")
      return [["break-before", value]];

    if(name == "page-break-after" || name == "break-after")
      return [["break-after", value]];

    if(name == "page-break-inside" || name == "break-inside")
      return [["break-inside", value]];

    return [[name, value]];
  }

  private compute(values: Map<string, string>, parent: Computed): Computed {
    const get = (name: string) => {
      const value = values.get(name);

      return value === undefined || value.toLowerCase() == "inherit" ? undefined : value.trim();
    };
    const inherits = (name: string) => values.get(name)?.toLowerCase() == "inherit";
    const root = this.root.size;
    const sizeValue = get("font-size");
    let size = parent.size;

    if(sizeValue !== undefined) {
      const lower = sizeValue.toLowerCase();
      const percent = /^([\d.]+)%$/.exec(lower);

      if(FONT_SIZES[lower] !== undefined)
        size = FONT_SIZES[lower]! * (root / 12);
      else if(lower == "smaller")
        size = parent.size / 1.2;
      else if(lower == "larger")
        size = parent.size * 1.2;
      else if(percent)
        size = parent.size * parseFloat(percent[1]!) / 100;
      else
        size = lengthOf(lower, parent.size, root) ?? parent.size;
    }

    const length = (name: string, fallback: number): number => {
      const value = get(name);

      if(value === undefined)
        return fallback;

      const percent = /^([\d.]+)%$/.exec(value);

      return percent ? this.containerWidth * parseFloat(percent[1]!) / 100 : lengthOf(value, size, root) ?? fallback;
    };
    const weight = get("font-weight")?.toLowerCase();
    const style = get("font-style")?.toLowerCase();
    const decoration = get("text-decoration") ?? get("text-decoration-line");
    const colour = (name: string, fallback: Colour | null): Colour | null => {
      const value = get(name);

      if(value === undefined)
        return fallback;

      if(value.toLowerCase() == "currentcolor")
        return color;

      return colourOf(value) ?? (value.toLowerCase() == "transparent" ? null : fallback);
    };
    const color = colourOf(get("color") ?? "") ?? parent.color;
    const lineHeightValue = get("line-height");
    let lineHeight = parent.lineHeight;

    if(lineHeightValue !== undefined) {
      if(lineHeightValue == "normal")
        lineHeight = 1.2;
      else if(/^[\d.]+$/.test(lineHeightValue))
        lineHeight = parseFloat(lineHeightValue);
      else {
        const percent = /^([\d.]+)%$/.exec(lineHeightValue);
        const points = percent ? size * parseFloat(percent[1]!) / 100 : lengthOf(lineHeightValue, size, root);

        lineHeight = points === null ? lineHeight : points / size;
      }
    }

    const border = (side: typeof SIDES[number]): CssBorder | null => {
      const kind = get(`border-${side}-style`)?.toLowerCase();

      if(kind === undefined || kind == "none" || kind == "hidden")
        return null;

      const widthValue = get(`border-${side}-width`)?.toLowerCase();
      const width = widthValue === undefined || widthValue == "medium" ? 2.25 : widthValue == "thin" ? 0.75 : widthValue == "thick" ? 3.75 : lengthOf(widthValue, size, root) ?? 2.25;

      return width > 0 ? { width, colour: colour(`border-${side}-color`, color) ?? color } : null;
    };
    const widthText = get("width");
    const widthPercent = widthText ? /^([\d.]+)%$/.exec(widthText) : null;
    const width = widthText === undefined || widthText == "auto" ? null : widthPercent ? { fraction: parseFloat(widthPercent[1]!) / 100 } : (lengthOf(widthText, size, root) ?? null) === null ? null : { points: lengthOf(widthText, size, root)! };
    const alignText = get("text-align")?.toLowerCase();
    const display = (get("display") ?? (inherits("display") ? parent.display : "inline")).toLowerCase();
    const breakBefore = get("break-before")?.toLowerCase();
    const breakAfter = get("break-after")?.toLowerCase();
    const margin = (side: typeof SIDES[number]) => get(`margin-${side}`)?.toLowerCase() == "auto" ? 0 : length(`margin-${side}`, 0);
    const vertical = get("vertical-align")?.toLowerCase();
    const arrange = this.arrangement(get, length, size, root);
    const floated = get("float")?.toLowerCase();
    const reverse = /row-reverse/.test(get("flex-direction") ?? "");

    return {
      display,
      color,
      background: colour("background-color", null),
      families: get("font-family") ? get("font-family")!.split(",").map(name => name.trim().replace(/^["']|["']$/g, "")).filter(Boolean) : parent.families,
      size,
      bold: weight === undefined ? parent.bold : weight == "bold" || weight == "bolder" || (/^\d+$/.test(weight) && parseInt(weight, 10) >= 600),
      italic: style === undefined ? parent.italic : style == "italic" || style == "oblique",
      underline: decoration === undefined ? parent.underline : /underline/.test(decoration) ? true : decoration.toLowerCase() == "none" ? false : parent.underline,
      strike: decoration === undefined ? parent.strike : /line-through/.test(decoration) ? true : decoration.toLowerCase() == "none" ? false : parent.strike,
      lineHeight,
      align: alignText === undefined ? parent.align : alignText == "center" ? "centre" : alignText == "right" || alignText == "end" ? "right" : alignText == "justify" ? "justify" : "left",
      textIndent: get("text-indent") === undefined ? parent.textIndent : length("text-indent", 0),
      whiteSpace: ((get("white-space")?.toLowerCase() as Computed["whiteSpace"] | undefined) ?? parent.whiteSpace),
      transform: ((get("text-transform")?.toLowerCase() as Computed["transform"] | undefined) ?? parent.transform),
      listStyle: get("list-style-type")?.toLowerCase() ?? parent.listStyle,
      margin: { top: margin("top"), right: margin("right"), bottom: margin("bottom"), left: margin("left") },
      marginAuto: { left: get("margin-left")?.toLowerCase() == "auto", right: get("margin-right")?.toLowerCase() == "auto" },
      padding: { top: length("padding-top", 0), right: length("padding-right", 0), bottom: length("padding-bottom", 0), left: length("padding-left", 0) },
      border: { top: border("top"), right: border("right"), bottom: border("bottom"), left: border("left") },
      width,
      maxWidth: get("max-width") && get("max-width") != "none" ? length("max-width", Infinity) : null,
      height: get("height") && get("height") != "auto" && !/%$/.test(get("height")!) ? length("height", 0) : null,
      collapse: get("border-collapse") === undefined ? parent.collapse : get("border-collapse")!.toLowerCase() == "collapse",
      verticalAlign: vertical === "top" || vertical === "baseline" ? "top" : vertical === "bottom" ? "bottom" : "middle",
      breakBefore: breakBefore == "page" || breakBefore == "always" || breakBefore == "left" || breakBefore == "right",
      breakAfter: breakAfter == "page" || breakAfter == "always" || breakAfter == "left" || breakAfter == "right",
      avoidBreak: /avoid/.test(get("break-inside") ?? ""),
      flexRow: /flex/.test(display) && !/column/.test(get("flex-direction") ?? ""),
      float: floated === "left" || floated === "right" ? floated : "none",
      gridContainer: /grid/.test(display) && arrange.columns !== null && arrange.columns.length > 0,
      arrange: { ...arrange, reverse },
    };
  }

  // How an element arranges its children if it's a flex row or a grid, and how it behaves as a child of either: what the flex and grid properties come to.
  private arrangement(get: (name: string) => string | undefined, length: (name: string, fallback: number) => number, size: number, root: number): Arrange {
    const side = (name: string): Arrange["items"] | null => {
      const value = get(name)?.toLowerCase();

      return value === undefined ? null : value == "center" ? "centre" : value == "flex-end" || value == "end" || value == "self-end" ? "end" : value == "flex-start" || value == "start" || value == "self-start" || value == "baseline" ? "start" : value == "stretch" || value == "normal" ? "stretch" : null;
    };
    const justify = get("justify-content")?.toLowerCase();
    const basisText = get("flex-basis")?.toLowerCase();
    const percent = basisText ? /^([\d.]+)%$/.exec(basisText) : null;
    const points = basisText && !percent && basisText != "auto" && basisText != "content" ? lengthOf(basisText, size, root) : null;
    const zero = percent ? parseFloat(percent[1]!) == 0 : points == 0;
    const span = parseInt(get("grid-column-span") ?? "1", 10);

    return {
      reverse: false,
      justify: justify == "center" ? "centre" : justify == "flex-end" || justify == "end" || justify == "right" ? "end" : justify == "space-between" ? "between" : justify == "space-around" ? "around" : justify == "space-evenly" ? "evenly" : "start",
      items: side("align-items") ?? "stretch",
      self: side("align-self"),
      rowGap: Math.max(0, length("row-gap", 0)),
      columnGap: Math.max(0, length("column-gap", 0)),
      grow: Math.max(0, parseFloat(get("flex-grow") ?? "0") || 0),
      fromZero: zero,
      basis: zero ? null : percent ? { fraction: parseFloat(percent[1]!) / 100 } : points !== null ? { points } : null,
      columns: Cascade.tracks(get("grid-template-columns"), size, root),
      span: Number.isFinite(span) && span > 1 ? Math.min(span, 100) : 1,
    };
  }

  // `grid-template-columns` as tracks: lengths, percentages, `fr`, `auto`, `repeat(n, …)` and `minmax(…)` (its upper bound); null if there's none or a word it doesn't know (`auto-fill`, names).
  private static tracks(text: string | undefined, size: number, root: number): GridTrack[] | null {
    if(text === undefined || text.toLowerCase() == "none")
      return null;

    const words = (value: string) => value.trim().split(/\s+(?![^(]*\))/).filter(Boolean);
    const one = (word: string): GridTrack[] | null => {
      const lower = word.toLowerCase();
      const repeat = /^repeat\(\s*(\d+)\s*,\s*(.+)\)$/i.exec(lower);

      if(repeat) {
        const inner = Cascade.tracks(repeat[2], size, root);
        const count = Math.min(parseInt(repeat[1]!, 10), 100);

        return inner ? Array.from({ length: count }, () => inner).flat() : null;
      }

      const minmax = /^minmax\(\s*([^,]+)\s*,\s*([^)]+)\)$/i.exec(lower);

      if(minmax)
        return one(minmax[2]!.trim());

      if(lower == "auto" || lower == "min-content" || lower == "max-content" || /^fit-content\(/.test(lower))
        return [{ kind: "auto" }];

      const fr = /^([\d.]+)fr$/.exec(lower);

      if(fr)
        return [{ kind: "fr", weight: parseFloat(fr[1]!) }];

      const percent = /^([\d.]+)%$/.exec(lower);

      if(percent)
        return [{ kind: "fraction", fraction: parseFloat(percent[1]!) / 100 }];

      const points = lengthOf(lower, size, root);

      return points === null ? null : [{ kind: "points", points }];
    };
    const tracks: GridTrack[] = [];

    for(const word of words(text)) {
      const found = one(word);

      if(!found)
        return null;

      tracks.push(...found);
    }

    return tracks;
  }
}

