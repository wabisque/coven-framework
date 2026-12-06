import { PAGE_SIZES } from "#internal/pdf";
import type { PageRule } from "#internal/html";
import { lengthOf } from "#internal/html";
import type { PdfEdges, PdfSize } from "#pdf";

// A page's width and height in points, turned on its side for landscape.
export function pageSizeOf(size: PdfSize, orientation: "portrait" | "landscape"): readonly [number, number] {
  const [width, height] = typeof size == "string" ? PAGE_SIZES[size] ?? PAGE_SIZES.A4! : size;

  return orientation == "landscape" ? [Math.max(width, height), Math.min(width, height)] : [Math.min(width, height), Math.max(width, height)];
}

// A link's address as PDF writes it in a string: ASCII, a character outside it percent-encoded, and \ ( ) escaped.
export function uriString(uri: string): string {
  return encodeURI(uri).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

// A page's `@page` rule as the document's settings: its paper by name or by two lengths, on its side if it says, and its margin.
export function pageRuleOf(rule: PageRule): { size?: PdfSize; orientation?: "portrait" | "landscape"; margin?: Required<PdfEdges> } {
  const out: { size?: PdfSize; orientation?: "portrait" | "landscape"; margin?: Required<PdfEdges> } = {};

  if(rule.size) {
    const tokens = rule.size.toLowerCase().split(/\s+/);
    const named = tokens.find(token => /^(a3|a4|a5|b5|letter|legal)$/.test(token));
    const lengths = tokens.map(token => lengthOf(token, 12, 12)).filter((length): length is number => length !== null);

    if(named)
      out.size = (named.length == 2 ? named.toUpperCase() : named) as PdfSize;
    else if(lengths.length)
      out.size = [lengths[0]!, lengths[1] ?? lengths[0]!];

    if(tokens.includes("landscape"))
      out.orientation = "landscape";
    else if(tokens.includes("portrait"))
      out.orientation = "portrait";
  }

  if(rule.margin)
    out.margin = { top: rule.margin[0], right: rule.margin[1], bottom: rule.margin[2], left: rule.margin[3] };

  return out;
}
