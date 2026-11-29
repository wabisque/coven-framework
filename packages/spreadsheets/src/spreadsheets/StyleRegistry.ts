import type { Border, BorderLine, CellStyle } from "#spreadsheets";
import { BUILT_IN_FORMATS, NAMED_FORMATS, xmlText } from "#internal/spreadsheets";

// The styles of a workbook (styles.xml): each distinct look a cell asks for is a font, a fill, a border, a number format and an alignment, put together as an
// "xf" with a number, which cells name. Asked for the same look twice, it gives the same number.
export default class StyleRegistry {
  private readonly fonts: string[] = [`<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>`];
  private readonly fills: string[] = [`<fill><patternFill patternType="none"/></fill>`, `<fill><patternFill patternType="gray125"/></fill>`];
  private readonly borders: string[] = [`<border><left/><right/><top/><bottom/><diagonal/></border>`];
  private readonly formats = new Map<string, number>();
  private readonly cellFormats: string[] = [`<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`];
  private readonly known = new Map<string, number>();

  // The number of a look; 0, the plain one, for none.
  index(style: CellStyle | undefined): number {
    if(!style)
      return 0;

    const key = JSON.stringify(style);
    const found = this.known.get(key);

    if(found !== undefined)
      return found;

    const font = this.part(this.fonts, this.fontOf(style), style.bold || style.italic || style.underline || style.strike || style.size || style.font || style.colour);
    const fill = this.part(this.fills, this.fillOf(style), style.fill, 2);
    const border = this.part(this.borders, this.borderOf(style), style.border);
    const format = this.formatOf(style.format);
    const alignment = this.alignmentOf(style);
    const xf = `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${format ? ` applyNumberFormat="1"` : ""}${font ? ` applyFont="1"` : ""}${fill ? ` applyFill="1"` : ""}${border ? ` applyBorder="1"` : ""}${alignment ? ` applyAlignment="1">${alignment}</xf>` : "/>"}`;

    this.cellFormats.push(xf);
    this.known.set(key, this.cellFormats.length - 1);

    return this.cellFormats.length - 1;
  }

  // The number of a format by its name or its code, declared if Excel hasn't it built in.
  private formatOf(format: string | undefined): number {
    if(!format)
      return 0;

    const code = NAMED_FORMATS[format] ?? format;
    const builtIn = BUILT_IN_FORMATS[code];

    if(builtIn !== undefined)
      return builtIn;

    const known = this.formats.get(code);

    if(known !== undefined)
      return known;

    const id = 164 + this.formats.size;

    this.formats.set(code, id);

    return id;
  }

  // The place of an item in a list, added if it isn't there; the first (the plain one) when `wanted` says there's nothing to it.
  private part(list: string[], item: string, wanted: unknown, first = 0): number {
    if(!wanted)
      return 0;

    const at = list.indexOf(item, first);

    if(at >= 0)
      return at;

    list.push(item);

    return list.length - 1;
  }

  private fontOf(style: CellStyle): string {
    return `<font>${style.bold ? "<b/>" : ""}${style.italic ? "<i/>" : ""}${style.strike ? "<strike/>" : ""}${style.underline ? "<u/>" : ""}<sz val="${style.size ?? 11}"/>${style.colour ? `<color rgb="${this.colour(style.colour)}"/>` : `<color theme="1"/>`}<name val="${xmlText(style.font ?? "Calibri")}"/><family val="2"/></font>`;
  }

  private fillOf(style: CellStyle): string {
    return style.fill ? `<fill><patternFill patternType="solid"><fgColor rgb="${this.colour(style.fill)}"/><bgColor indexed="64"/></patternFill></fill>` : "";
  }

  private borderOf(style: CellStyle): string {
    const { border } = style;
    const sides = typeof border == "string" || (border && "style" in border) ? { left: border, right: border, top: border, bottom: border } : border ?? {};
    const side = (name: string, line: BorderLine | Border | undefined) => {
      if(!line)
        return `<${name}/>`;

      const { style: kind, colour } = typeof line == "string" ? { style: line, colour: undefined } : line;

      return `<${name} style="${kind}"><color ${colour ? `rgb="${this.colour(colour)}"` : `auto="1"`}/></${name}>`;
    };

    return `<border>${side("left", sides.left)}${side("right", sides.right)}${side("top", sides.top)}${side("bottom", sides.bottom)}<diagonal/></border>`;
  }

  private alignmentOf(style: CellStyle): string {
    const horizontal = style.align == "centre" ? "center" : style.align;
    const vertical = style.vertical == "centre" ? "center" : style.vertical;
    const parts = `${horizontal ? ` horizontal="${horizontal}"` : ""}${vertical ? ` vertical="${vertical}"` : ""}${style.wrap ? ` wrapText="1"` : ""}${style.indent ? ` indent="${Math.max(0, Math.floor(style.indent))}"` : ""}`;

    return parts ? `<alignment${parts}/>` : "";
  }

  // A colour as Excel writes it: ARGB, opaque. `RRGGBB` and `#RRGGBB` are taken.
  private colour(colour: string): string {
    const hex = colour.replace(/^#/, "").toUpperCase();

    if(!/^[0-9A-F]{6}$/.test(hex))
      throw new Error(`"${colour}" isn't a colour: six hexadecimal digits, as 1F4E79 or #1F4E79.`);

    return `FF${hex}`;
  }

  // styles.xml.
  xml(): string {
    const formats = [...this.formats].map(([code, id]) => `<numFmt numFmtId="${id}" formatCode="${xmlText(code)}"/>`).join("");

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + (formats ? `<numFmts count="${this.formats.size}">${formats}</numFmts>` : "")
      + `<fonts count="${this.fonts.length}">${this.fonts.join("")}</fonts>`
      + `<fills count="${this.fills.length}">${this.fills.join("")}</fills>`
      + `<borders count="${this.borders.length}">${this.borders.join("")}</borders>`
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
      + `<cellXfs count="${this.cellFormats.length}">${this.cellFormats.join("")}</cellXfs>`
      + `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/></styleSheet>`;
  }
}
