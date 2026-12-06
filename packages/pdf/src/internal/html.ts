import { readFileSync } from "node:fs";
import type { Colour } from "#internal/pdf";

// ---------- The tree HTML is read into ----------

export interface HtmlElement {
  readonly type: "element";
  readonly tag: string;
  readonly attrs: Record<string, string>;
  readonly children: HtmlNode[];
  parent: HtmlElement | null;
  // A `<body>` the markup didn't have: the page's own rules for `body` reach it, a browser's don't (markup without one has no margin).
  readonly synthetic?: boolean;
}

export interface HtmlText {
  readonly type: "text";
  readonly text: string;
  parent: HtmlElement | null;
}

export type HtmlNode = HtmlElement | HtmlText;

// Tags with no end tag and no children.
export const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

// Tags whose content is text, not markup.
export const RAW_TEXT_TAGS = new Set(["script", "style", "textarea", "title"]);

// What an element implicitly closes when it opens: `<li>` the open `<li>`, `<td>` the open cell, `<p>` the open paragraph when a block starts.
export const CLOSES: Readonly<Record<string, readonly string[]>> = {
  li: ["li"],
  dt: ["dt", "dd"],
  dd: ["dt", "dd"],
  tr: ["tr", "td", "th"],
  td: ["td", "th"],
  th: ["td", "th"],
  thead: ["thead", "tbody", "tfoot", "tr", "td", "th"],
  tbody: ["thead", "tbody", "tfoot", "tr", "td", "th"],
  tfoot: ["thead", "tbody", "tfoot", "tr", "td", "th"],
  option: ["option"],
};

export const BLOCK_TAGS = new Set(["address", "article", "aside", "blockquote", "div", "dl", "fieldset", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "main", "nav", "ol", "p", "pre", "section", "table", "ul"]);

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™", euro: "€", pound: "£", yen: "¥", cent: "¢",
  hellip: "…", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", sbquo: "‚", bdquo: "„", bull: "•",
  middot: "·", times: "×", divide: "÷", deg: "°", plusmn: "±", frac12: "½", frac14: "¼", frac34: "¾", laquo: "«", raquo: "»",
  sect: "§", para: "¶", dagger: "†", permil: "‰", micro: "µ", iexcl: "¡", iquest: "¿", shy: "­", ensp: " ", emsp: " ",
  thinsp: " ", larr: "←", rarr: "→", check: "✓",
};

// Character references decoded: &amp; &#39; &#x20AC; and the common named ones; one that isn't known is left as it was written.
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (whole, name: string) => {
    if(name.startsWith("#")) {
      const code = name[1] == "x" || name[1] == "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);

      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }

    return ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? whole;
  });
}

// ---------- What the styles come to ----------

export interface CssBorder {
  readonly width: number;
  readonly colour: Colour;
}

// An element's style as it comes out of the cascade, lengths in points: the values a document is laid out from.
export interface Computed {
  display: string;
  color: Colour;
  background: Colour | null;
  families: readonly string[];
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  lineHeight: number;
  align: "left" | "right" | "centre" | "justify";
  textIndent: number;
  whiteSpace: "normal" | "pre" | "pre-wrap" | "nowrap";
  transform: "none" | "uppercase" | "lowercase" | "capitalize";
  listStyle: string;
  margin: { top: number; right: number; bottom: number; left: number };
  marginAuto: { left: boolean; right: boolean };
  padding: { top: number; right: number; bottom: number; left: number };
  border: { top: CssBorder | null; right: CssBorder | null; bottom: CssBorder | null; left: CssBorder | null };
  width: { points: number } | { fraction: number } | null;
  maxWidth: number | null;
  height: number | null;
  collapse: boolean;
  verticalAlign: "top" | "middle" | "bottom";
  breakBefore: boolean;
  breakAfter: boolean;
  avoidBreak: boolean;
  // A flex row: `display: flex` (or `inline-flex`) that isn't a column.
  flexRow: boolean;
  // A grid: `display: grid` with `grid-template-columns` it can read.
  gridContainer: boolean;
  // `float: left` or `right` (H58): beside what follows it, not text running round it.
  float: "none" | "left" | "right";
  // How it lays its children out if it's a flex row or a grid, and how it takes part in one if it's a child of either (H58).
  arrange: Arrange;
}

// One track of `grid-template-columns`: a length, a share of the width, `fr` of what's left, or as wide as what's in it.
export type GridTrack =
  | { readonly kind: "points"; readonly points: number }
  | { readonly kind: "fraction"; readonly fraction: number }
  | { readonly kind: "fr"; readonly weight: number }
  | { readonly kind: "auto" };

export interface Arrange {
  readonly reverse: boolean;
  readonly justify: "start" | "end" | "centre" | "between" | "around" | "evenly";
  // `align-items` of a container and `align-self` of a child (null: the container's); "stretch" is the default.
  readonly items: "stretch" | "start" | "centre" | "end";
  readonly self: "stretch" | "start" | "centre" | "end" | null;
  readonly rowGap: number;
  readonly columnGap: number;
  // As a child: `flex-grow`, whether its basis is nothing (`flex: 1`) rather than its content, and `flex-basis` if it's a length.
  readonly grow: number;
  readonly fromZero: boolean;
  readonly basis: { readonly points: number } | { readonly fraction: number } | null;
  // `grid-template-columns`, and as a child how many tracks `grid-column: span n` takes.
  readonly columns: readonly GridTrack[] | null;
  readonly span: number;
}

// What a page asks for in `@page`: its size, if it says, and its margin.
export interface PageRule {
  size?: string;
  margin?: readonly [number, number, number, number];
}

// ---------- Lengths and fonts ----------

// A CSS length in points: px 0.75, pt 1, pc 12, in 72, cm and mm by the inch, em and rem by the sizes given; a number alone is points (a unitless 0 is 0). Null for what isn't one.
export function lengthOf(value: string, em: number, root: number): number | null {
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|pt|pc|in|cm|mm|q|em|rem|ex|ch)?$/i.exec(value.trim());

  if(!match)
    return null;

  const amount = parseFloat(match[1]!);
  const unit = (match[2] ?? "").toLowerCase();

  switch(unit) {
    case "px": return amount * 0.75;
    case "pt": return amount;
    case "pc": return amount * 12;
    case "in": return amount * 72;
    case "cm": return amount * 72 / 2.54;
    case "mm": return amount * 72 / 25.4;
    case "q": return amount * 72 / 101.6;
    case "em": return amount * em;
    case "ex": case "ch": return amount * em * 0.5;
    case "rem": return amount * root;
    default: return amount == 0 ? 0 : amount;
  }
}

// font-size's keywords, in points.
export const FONT_SIZES: Readonly<Record<string, number>> = {
  "xx-small": 6.75, "x-small": 7.5, small: 9.75, medium: 12, large: 13.5, "x-large": 18, "xx-large": 24, "xxx-large": 36,
};

// The tags a page's own styles start from (the "user agent" sheet): what a browser shows with none of the page's.
export const USER_AGENT_CSS = `
html, body, div, p, h1, h2, h3, h4, h5, h6, ul, ol, dl, dt, dd, blockquote, pre, hr, form, fieldset, section, article, header, footer, nav, main, aside, address, figure, figcaption, caption, center { display: block }
li { display: list-item }
table { display: table; border-collapse: separate }
thead { display: table-header-group } tbody { display: table-row-group } tfoot { display: table-footer-group }
tr { display: table-row } td, th { display: table-cell }
head, script, style, title, meta, link, template, base, input, select, textarea, button, svg, canvas, video, audio, iframe, object, embed, noscript { display: none }
body { margin: 8px }
h1 { font-size: 2em; margin: 0.67em 0; font-weight: bold }
h2 { font-size: 1.5em; margin: 0.83em 0; font-weight: bold }
h3 { font-size: 1.17em; margin: 1em 0; font-weight: bold }
h4 { margin: 1.33em 0; font-weight: bold }
h5 { font-size: 0.83em; margin: 1.67em 0; font-weight: bold }
h6 { font-size: 0.67em; margin: 2.33em 0; font-weight: bold }
p, dl, fieldset, figure { margin: 1em 0 }
blockquote { margin: 1em 40px }
ul, ol { margin: 1em 0; padding-left: 40px }
ul { list-style-type: disc } ol { list-style-type: decimal }
ul ul, ol ul { list-style-type: circle } ul ul ul, ol ol ul, ul ol ul, ol ul ul { list-style-type: square }
ul ul, ol ol, ul ol, ol ul { margin: 0 }
dd { margin-left: 40px }
pre { font-family: monospace; white-space: pre; margin: 1em 0 }
code, kbd, samp, tt { font-family: monospace }
hr { margin: 0.5em 0; border: 1px inset #9a9a9a }
b, strong, th { font-weight: bold }
i, em, cite, var, dfn { font-style: italic }
u, ins { text-decoration: underline }
s, strike, del { text-decoration: line-through }
a { color: #0000ee; text-decoration: underline }
small { font-size: 0.83em } big { font-size: 1.17em } sub, sup { font-size: 0.83em }
mark { background-color: #ffff00 }
th { text-align: center }
td, th { padding: 1px }
table { border-spacing: 2px }
caption { text-align: center }
center { text-align: center }
address { font-style: italic }
`;

// ---------- CSS rules ----------

export interface Declaration {
  readonly name: string;
  readonly value: string;
  readonly important: boolean;
}

export interface Step {
  readonly combinator: " " | ">" | "+" | "~" | null;
  readonly tag: string | null;
  readonly id: string | null;
  readonly classes: readonly string[];
  readonly attributes: readonly { readonly name: string; readonly operator: string; readonly value: string }[];
  readonly pseudos: readonly string[];
}

export interface Selector {
  readonly steps: readonly Step[];
  readonly specificity: number;
}

export interface Rule {
  readonly selector: Selector;
  readonly declarations: readonly Declaration[];
  readonly order: number;
}

// ---------- The cascade ----------

export interface Entry extends Declaration {
  readonly origin: number;
  readonly specificity: number;
  readonly order: number;
}

export const SIDES = ["top", "right", "bottom", "left"] as const;

// ---------- Rendering ----------

// What HTML is rendered with: where text starts (its family, size in points and colour), where pictures that aren't inline come from, and styles to add to the page's own.
export interface HtmlOptions {
  readonly font?: string;
  readonly fontSize?: number;
  readonly colour?: string;
  // Gives a picture's bytes (or its path) for an `<img src>` that isn't a `data:` address; none means it isn't loaded. Files and addresses are the app's to allow.
  readonly resolveImage?: (src: string) => Uint8Array | string | null | undefined;
  // Gives a font's bytes (or its path) for a `url()` of an `@font-face` that isn't a `data:` address (H58); none means it isn't loaded, the way `resolveImage` is.
  readonly resolveFont?: (src: string) => Uint8Array | string | null | undefined;
  // CSS added after the page's own `<style>`.
  readonly css?: string;
}

// An `@font-face` rule, as the sheet read it: the family, which face of it, and the addresses of its `src`.
export interface FontFaceRule {
  readonly family: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly sources: readonly string[];
}

// The fonts of `@font-face` rules, by family: for each face the first of its sources that gives a usable font — a `data:` address's bytes, or what the app's `resolveFont`
// gives; nothing is fetched or read from disk otherwise, as with pictures. A source that's missing, can't be read, or isn't a TrueType font (WOFF and OpenType/CFF, the
// web's formats, aren't) is skipped, and a face with none is left out: the text falls back to the next family, not an error. A family with a bold face and no regular one
// takes that face for regular too, as the browser's nearest match would.
export function fontFamiliesOf(
  rules: readonly FontFaceRule[],
  resolve: HtmlOptions["resolveFont"],
  usable: (bytes: Uint8Array) => boolean,
): Map<string, { regular: Uint8Array; bold?: Uint8Array; italic?: Uint8Array; boldItalic?: Uint8Array }> {
  const families = new Map<string, { regular?: Uint8Array; bold?: Uint8Array; italic?: Uint8Array; boldItalic?: Uint8Array }>();

  for(const rule of rules) {
    const key = rule.bold && rule.italic ? "boldItalic" : rule.bold ? "bold" : rule.italic ? "italic" : "regular";

    for(const source of rule.sources) {
      let bytes: Uint8Array | null | undefined;

      try {
        const data = /^data:[^,;]*(?:;[^,]*)?;base64,(.*)$/is.exec(source);

        if(data)
          bytes = Buffer.from(data[1] ?? "", "base64");
        else {
          const given = resolve?.(source);

          bytes = typeof given == "string" ? readFileSync(given) : given;
        }
      } catch {
        bytes = null;
      }

      if(bytes && usable(bytes)) {
        const entry = families.get(rule.family) ?? {};

        entry[key] ??= bytes;
        families.set(rule.family, entry);

        break;
      }
    }
  }

  const complete = new Map<string, { regular: Uint8Array; bold?: Uint8Array; italic?: Uint8Array; boldItalic?: Uint8Array }>();

  for(const [family, entry] of families) {
    const regular = entry.regular ?? entry.bold ?? entry.italic ?? entry.boldItalic;

    if(regular)
      complete.set(family, { ...entry, regular });
  }

  return complete;
}

// The marker of a list item: its bullet or its number as the list's style says.
export function markerText(style: string, index: number): string {
  const alpha = (n: number, base: number) => { let text = ""; for(let rest = n; rest > 0; rest = Math.floor((rest - 1) / 26)) text = String.fromCharCode(base + (rest - 1) % 26) + text; return text || String(n); };
  const roman = (n: number, upper: boolean) => {
    const table: [number, string][] = [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
    let rest = n;
    let text = "";

    for(const [value, letters] of table)
      while(rest >= value) { text += letters; rest -= value; }

    return upper ? text.toUpperCase() : text;
  };

  switch(style) {
    case "none": return "";
    case "circle": return "o";
    case "square": return "-";
    case "decimal": return `${index}.`;
    case "decimal-leading-zero": return `${String(index).padStart(2, "0")}.`;
    case "lower-alpha": case "lower-latin": return `${alpha(index, 97)}.`;
    case "upper-alpha": case "upper-latin": return `${alpha(index, 65)}.`;
    case "lower-roman": return `${roman(index, false)}.`;
    case "upper-roman": return `${roman(index, true)}.`;
    default: return "•";
  }
}
