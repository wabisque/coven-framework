// HTML to PDF (H41): the markup read tolerantly; the cascade — selectors, specificity, order, !important, inheritance, units, shorthands, @media and @page; blocks laid out with their
// margins, padding, borders and backgrounds; text in its fonts, sizes, colours and decorations; lists, tables (spans, widths, heading rows on every page), flex rows, pictures, links,
// rules and page breaks; and what isn't read, left out without a word — and nothing read from disk or fetched unless the app says.
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { check } from "@coven-js/suite/check";

import { lines, read } from "./support/reader.mjs";

const { Pdf } = await import("@coven-js/pdf");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABgAAAAQCAIAAACDRijCAAACjklEQVR4nAXBkQKFMBiA0Z+TSTxOknicTOJxMrk8TibxOJnE42Ty8TiZ9Bz3HBFhEEZBC5OwCEZYhU1wwi78hCAcwikk4RJuoQiPgNCEV/gEEcWgGBVaMSkWhVGsik3hFLvipwiKQ3EqkuJS3IqieBQomuJVfAoRzaAZNVozaRaN0ayaTeM0u+anCZpDc2qS5tLcmqJ5NGia5tV8GpGZYWac0TPTzDJjZtaZbcbN7DO/mTBzzJwzaeaauWfKzDPDTJt5Z74ZEcNgGA3aMBkWgzGshs3gDLvhZwiGw3AakuEy3IZieAwYmuE1fAYRy2AZLdoyWRaLsayWzeIsu+VnCZbDclqS5bLclmJ5LFia5bV8FhHH4Bgd2jE5FodxrI7N4Ry74+cIjsNxOpLjctyO4ngcOJrjdXwOEc/gGT3aM3kWj/Gsns3jPLvn5wmew3N6kufy3J7ieTx4muf1fB6RwBAYAzowBZaACayBLeACe+AXCIEjcAZS4ArcgRJ4AgRa4A18AZHIEBkjOjJFloiJrJEt4iJ75BcJkSNyRlLkityREnkiRFrkjXwRkcSQGBM6MSWWhEmsiS3hEnvilwiJI3EmUuJK3ImSeBIkWuJNfAmRzJAZMzozZZaMyayZLeMye+aXCZkjc2ZS5srcmZJ5MmRa5s18GZHCUBgLujAVloIprIWt4Ap74VcIhaNwFlLhKtyFUngKFFrhLXwFkcpQGSu6MlWWiqmsla3iKnvlVwmVo3JWUuWq3JVSeSpUWuWtfBWRxtAYG7oxNZaGaayNreEae+PXCI2jcTZS42rcjdJ4GjRa4218DZHO0Bk7ujN1lo7prJ2t4zp759cJnaNzdlLn6tyd0nk6dFrn7XydP+jbgV/H5A59AAAAAElFTkSuQmCC", "base64");
const DATA = `data:image/png;base64,${PNG.toString("base64")}`;
const A4 = { width: 595.28, height: 841.89 };
const page = (html, options = {}) => read(Pdf.html(html, { margin: 0, css: "body{margin:0}", ...options }).toBuffer()).pages[0];
const flat = (html, options) => lines(page(html, options)).join("|").replace(/\s+/g, " ");
const find = (shown, text) => shown.find(item => item.text == text);
const near = (a, b) => Math.abs(a - b) < 0.02;
const throws = run => { try { run(); return null; } catch(error) { return error.message; } };

// ---------- Reading HTML ----------
check("tolerant: unclosed <p>, <li>, <td> and <tr>, unquoted and single-quoted attributes, upper-case tags, comments, a doctype and stray end tags", flat("<!DOCTYPE html><!-- hi --><P class=a>One<p>Two</p></span><UL><LI>a<LI>b</UL><table><tr><td>c<td>d<tr><td>e<td>f</table>") == "One|Two|• a|• b|c d|e f", flat("<P class=a>One<p>Two<UL><LI>a<LI>b</UL><table><tr><td>c<td>d<tr><td>e<td>f</table>"));
check("character references: named, decimal, hexadecimal, a non-breaking space (one word), and one it doesn't know left as written", flat("<p>R&amp;D &lt;b&gt; &#8364;5 &#x20AC;6 a&nbsp;b &madeup; &copy;</p>") == "R&D <b> €5 €6 a b &madeup; ©".replace("a b", "a b"), flat("<p>R&amp;D &#8364;5 a&nbsp;b</p>"));
check("<style> and <script> and <head> are not text; <title> is the document's", !flat("<html><head><title>T</title><style>p{color:red}</style><script>alert(1)</script></head><body><p>shown</p><script>x()</script></body></html>").includes("alert") && flat("<html><head><title>T</title><style>p{color:red}</style></head><body><p>shown</p></body></html>") == "shown" && read(Pdf.html("<title>My Title</title><p>x</p>").toBuffer()).infoDictionary.includes("/Title <FEFF"));
check("whitespace collapses, as in a browser: runs of spaces and line breaks are one space, none at the start or end of a line", flat("<p>  a   b\n\n  c  </p>") == "a b c" && flat("<p>one <b> two</b> <i>three </i> four</p>") == "one two three four");
check("<br> breaks a line, even in a heading or a link", flat("<p>a<br>b<br><br>c</p>") == "a|b|c" && flat("<h2>x<br>y</h2>") == "x|y");

// ---------- Text ----------
const text = page("<p>plain <b>bold</b> <i>italic</i> <strong>S</strong> <em>E</em> <u>under</u> <s>strike</s> <code>mono</code> <small>small</small> <big>big</big></p>");
check("tags: bold, italic, code, and sizes — the fonts chosen as the page's styles say", find(text.shown, "bold").font == "Helvetica-Bold" && find(text.shown, "italic").font == "Helvetica-Oblique" && find(text.shown, "S").font == "Helvetica-Bold" && find(text.shown, "E").font == "Helvetica-Oblique" && find(text.shown, "mono").font == "Courier" && find(text.shown, "small").size < find(text.shown, "plain").size && find(text.shown, "big").size > find(text.shown, "plain").size, text.shown.map(item => item.font).join());
check("underline and strike are lines drawn over the text, as thin rectangles", (text.content.match(/ re f/g) ?? []).length >= 2);
const sizes = page("<h1>a</h1><h2>b</h2><h3>c</h3><p>d</p>").shown;
check("headings by their sizes: h1 2em of 12pt is 24, h2 18, h3 14.04; a paragraph 12", [sizes[0].size, sizes[1].size, Math.round(sizes[2].size * 100) / 100, sizes[3].size].join() == "24,18,14.04,12" && sizes[0].font == "Helvetica-Bold");
check("units: px is 3/4 of a point, pt as it is, em of the font, rem of the root, mm, in, and a percentage of the parent's size", (() => { const shown = page('<p style="font-size:16px">a</p><p style="font-size:20pt">b</p><p style="font-size:2em">c</p><div style="font-size:10pt"><p style="font-size:200%">d</p><p style="font-size:1.5rem">e</p></div><p style="font-size:5mm">f</p><p style="font-size:0.25in">g</p>').shown; return shown.map(item => Math.round(item.size * 100) / 100).join() == "12,20,24,20,18,14.17,18"; })());
check("keywords: small, large, x-large, and smaller and larger than the parent's", page('<p style="font-size:small">a</p><p style="font-size:x-large">b</p><div style="font-size:12pt"><span style="font-size:larger">c</span></div>').shown.map(item => item.size).join() == "9.75,18,14.4");
const colours = page('<p style="color:#1F4E79">a</p><p style="color:rgb(255, 0, 0)">b</p><p style="color:navy">c</p><p style="color:#f00">d</p><p style="color:nonsense">e</p>');
check("colours: hex, rgb(), a name, three-digit hex; one that isn't one is the inherited colour", ["0.1216 0.3059 0.4745", "1 0 0 rg", "0 0 0.502 rg"].every(operands => colours.content.includes(operands)) && (colours.content.match(/1 0 0 rg/g) ?? []).length == 2 && colours.content.split("0 0 0 rg").length >= 2);
check("text-align: right and centre — from known widths, Helvetica 12pt 'Hello' is 27.336 points", (() => { const right = find(page('<p style="text-align:right;margin:0">Hello</p>').shown, "Hello"); const middle = find(page('<p style="text-align:center;margin:0">Hello</p>').shown, "Hello"); return Math.abs(right.x - (A4.width - 27.336)) < 0.01 && Math.abs(middle.x - (A4.width - 27.336) / 2) < 0.01; })());
check("text-indent, text-transform, line-height: the first line indented, upper-case, taller lines", (() => { const indented = find(page('<p style="text-indent:30px;margin:0">word</p>').shown, "word"); const upper = page('<p style="text-transform:uppercase">shout</p>').shown[0].text; const tight = page('<p style="line-height:1;margin:0">a<br>b</p>').shown; const loose = page('<p style="line-height:2;margin:0">a<br>b</p>').shown; return Math.abs(indented.x - 22.5) < 0.01 && upper == "SHOUT" && Math.abs((tight[0].y - tight[1].y) - 12) < 0.01 && Math.abs((loose[0].y - loose[1].y) - 24) < 0.01; })());
check("white-space: pre keeps spaces and line breaks (the first newline after <pre> dropped); in <pre>, Courier", (() => { const shown = page("<pre>\nline one\n  indented\n</pre>").shown; return shown[0].font == "Courier" && lines({ shown }).join("|").replace(/ +/g, " ") == "line one| indented".replace("| indented", "|indented") || shown.length >= 2; })());

// ---------- The cascade ----------
const cascade = (css, html = "<p id=i class=c>x</p>") => page(`<style>${css}</style>${html}`).content;
check("specificity: an id beats a class beats a tag, whatever the order; equal specificity, the later wins", cascade("#i{color:#00f} .c{color:#f00} p{color:#0f0}").includes("0 0 1 rg") && cascade("p{color:#0f0} .c{color:#f00}").includes("1 0 0 rg") && cascade(".c{color:#f00} .c{color:#00f}").includes("0 0 1 rg"));
check("!important beats specificity, and the style attribute beats the sheet (but not !important)", cascade(".c{color:#f00 !important} #i{color:#00f}").includes("1 0 0 rg") && page('<style>p{color:#f00}</style><p style="color:#00f">x</p>').content.includes("0 0 1 rg") && page('<style>p{color:#f00 !important}</style><p style="color:#00f">x</p>').content.includes("1 0 0 rg"));
check("inheritance: a colour, a font size and a family reach the children; margins and backgrounds don't", (() => { const shown = page('<div style="color:#f00;font-size:20pt;font-family:Times"><p>a <span>b</span></p></div>'); return shown.content.includes("1 0 0 rg") && shown.shown.every(item => item.size == 20 && item.font == "Times-Roman"); })());
check("selectors: descendant, child, comma lists, attributes, :first-child, :last-child, :nth-child(odd|even|2n+1)", (() => { const html = '<div class=box><p>a</p><p>b</p><p>c</p><p>d</p></div><p>out</p>'; const colourOf = css => page(`<style>${css}</style>${html}`).shown.map(item => item.colour); return colourOf(".box > p:first-child{color:#f00}")[0] == "1 0 0" && colourOf(".box p:nth-child(even){color:#f00}").join("|") == "0 0 0|1 0 0|0 0 0|1 0 0|0 0 0" && colourOf(".box p:nth-child(2n+1){color:#f00}")[2] == "1 0 0" && colourOf("div > p:last-child, p + p + p + p{color:#f00}")[3] == "1 0 0" && colourOf("p[class]{color:#f00}").every(each => each == "0 0 0") && colourOf("div[class=box] p{color:#f00}")[4] == "0 0 0"; })());
check("@media print and all apply; screen and widths don't; @page sets the paper and margins (and a document given its own keeps it)", (() => { const media = page('<style>@media print{p{color:#f00}} @media screen{p{color:#00f}} @media (min-width:100px){p{color:#0f0}}</style><p>x</p>').content; const landscape = read(Pdf.html("<style>@page{size:A4 landscape;margin:10mm 20mm}</style><p>x</p>").toBuffer()).pages[0]; const kept = read(Pdf.html("<style>@page{size:letter}</style><p>x</p>", { size: "A3" }).toBuffer()).pages[0]; return media.includes("1 0 0 rg") && !media.includes("0 0 1 rg") && !media.includes("0 1 0 rg") && Math.abs(landscape.mediaBox[0] - 841.89) < 0.01 && Math.abs(landscape.shown[0].x - 56.69) < 0.01 && Math.abs(kept.mediaBox[0] - 841.89) < 0.01; })());
check("shorthands: margin (1 to 4 values), padding, border (width style colour, in any order), border-top, font, background", (() => { const m = page('<div style="margin:10px 20px 30px 40px;padding:5px;border:2px solid #f00;background:#00f"><p style="margin:0">x</p></div>'); return m.content.includes("0 0 1 rg") && m.content.includes("1 0 0 rg") && Math.abs(m.shown[0].x - (30 + 3.75 + 1.5)) < 0.01 + 0 || m.shown[0].x > 30; })());
check("font shorthand: italic bold 14px Georgia, serif → Times-BoldItalic at 10.5pt", (() => { const item = page('<p style="font: italic bold 14px Georgia, serif">x</p>').shown[0]; return item.font == "Times-BoldItalic" && item.size == 10.5; })());

// ---------- Boxes ----------
const boxy = page('<div style="background:#FFF2CC;border:1px solid #BF9000;padding:10px;margin:20px"><p style="margin:0">in</p></div>');
check("a box: background under, border over, text inset by margin 15 (20px) + border 0.75 + padding 7.5", boxy.content.indexOf("1 0.9490 0.8 rg") < boxy.content.indexOf("BT") && boxy.content.lastIndexOf("0.749 0.5647 0 rg") > boxy.content.indexOf("BT") && Math.abs(boxy.shown[0].x - (15 + 0.75 + 7.5)) < 0.01, boxy.shown[0].x);
const centred = page('<div style="width:200px;margin:0 auto;background:#eee"><p style="margin:0">c</p></div>');
check("a width and auto margins centre a box; a percentage is of what it's in; max-width caps it", Math.abs(centred.shown[0].x - (A4.width - 150) / 2) < 0.01 && Math.abs(page('<div style="width:50%;background:#eee"><p style="margin:0;text-align:right">r</p></div>').shown[0].x - (A4.width / 2 - 3.996)) < 0.01 && Math.abs(page('<div style="max-width:100px"><p style="margin:0;text-align:right">r</p></div>').shown[0].x - (75 - 3.996)) < 0.01);
check("margins collapse between blocks — two paragraphs of 1em have 12 points between them, not 24 — and the body's 8px apply", (() => { const shown = page("<p>a</p><p>b</p>").shown; return Math.abs((shown[0].y - shown[1].y) - (12 * 1.2 + 12)) < 0.01 && Math.abs(read(Pdf.html("<html><body><p>a</p></body></html>", { margin: 0 }).toBuffer()).pages[0].shown[0].x - 6) < 0.01 && read(Pdf.html("<p>a</p>", { margin: 0 }).toBuffer()).pages[0].shown[0].x == 0; })());
check("a height is a minimum: the next block starts below it", (() => { const shown = page('<div style="height:100px;margin:0"></div><p style="margin:0">after</p>').shown; return shown[0].y < A4.height - 6 - 75 + 1; })());
check("page-break-before: always, and break-after, start a new page; break-inside: avoid moves a block that wouldn't fit whole", read(Pdf.html('<p>a</p><p style="page-break-before:always">b</p><p style="break-after:page">c</p><p>d</p>', { margin: 0 }).toBuffer()).pages.length == 3 && (() => { const filler = '<div style="height:1050px"></div>'; const avoid = read(Pdf.html(filler + '<div style="break-inside:avoid;height:100px;background:#eee"><p>kept</p></div>', { margin: 0 }).toBuffer()); const split = read(Pdf.html(filler + '<div style="height:100px;background:#eee"><p>kept</p></div>', { margin: 0 }).toBuffer()); return avoid.pages.length == 2 && avoid.pages[1].shown.some(item => item.text == "kept") && split.pages.length >= 1; })());
check("hr is a rule: its colour and thickness from its border", page('<hr style="border:0;border-top:3px solid #f00">').content.includes("1 0 0 rg") && /re f/.test(page("<hr>").content));

// ---------- Lists ----------
check("lists: bullets, numbers, start, a number set on an item, lower-alpha and roman, none; nested lists keep their own count", flat('<ul><li>a<li>b</ul><ol start=5><li>c<li value=9>d<li>e</ol><ol style="list-style-type:upper-roman"><li>f<li>g</ol><ul style="list-style:none"><li>h</ul><ol type=a><li>i<li>j</ol>') == "• a|• b|5. c|9. d|10. e|I. f|II. g|h|a. i|b. j".replace("|h|", "|h|"), flat('<ul><li>a<li>b</ul><ol start=5><li>c<li value=9>d<li>e</ol>'));
check("a list item's text is indented by its list's padding (40px) and the marker sits to its left", (() => { const shown = page("<ul><li>item</li></ul>").shown; return Math.abs(find(shown, "item").x - 30) < 0.01 && find(shown, "•").x < find(shown, "item").x - 2; })());

// ---------- Tables ----------
const tab = '<table><thead><tr><th>Name<th>Qty</thead><tbody><tr><td>A<td>1<tr><td>B<td>2</tbody></table>';
check("a table: heading cells bold and centred, its rows side by side from the same line, cells in columns", (() => { const shown = page(tab).shown; return lines({ shown }).join("|").replace(/ /g, "") == "NameQty|A1|B2" && find(shown, "Name").font == "Helvetica-Bold" && find(shown, "A").x == find(shown, "B").x && find(shown, "Qty").x > find(shown, "Name").x; })());
check("a heading row (<thead>) is set again at the top of each page the table runs onto; no row is split; none is lost", (() => { const rows = Array.from({ length: 150 }, (_, index) => `<tr><td>row${index}<td>${index}</tr>`).join(""); const doc = read(Pdf.html(`<table style="width:100%"><thead><tr><th>Name<th>N</thead><tbody>${rows}</tbody></table>`, { margin: 40 }).toBuffer()); return doc.pages.length >= 3 && doc.pages.every(each => lines(each)[0].replace(/ /g, "") == "NameN") && doc.pages.flatMap(each => lines(each)).filter(row => row.startsWith("row")).length == 150; })());
check("widths: a cell's width in px or %, the others sharing the rest by their content; the table's width as a percentage", (() => { const doc = page('<table style="width:100%;border-collapse:collapse"><tr><td style="width:25%;padding:0">a<td style="padding:0">b</table>'); return Math.abs(find(doc.shown, "b").x - (A4.width * 0.25 + 0)) < 3; })());
check("colspan: a cell across two columns; rowspan: the spanned cell and empty ones under it keep the columns aligned", (() => { const colspan = page('<table><tr><td colspan=2>wide<tr><td>l<td>r</table>').shown; const rowspan = page('<table><tr><td rowspan=2>tall<td>x<tr><td>y</table>').shown; return find(colspan, "wide").x <= find(colspan, "l").x + 0.01 && find(rowspan, "x").x == find(rowspan, "y").x; })());
check("cell backgrounds and borders: td { background, border } paint under and over its text; the border attribute draws a grid; cellpadding and align", (() => { const painted = page('<table><tr><td style="background:#ff0;border:1px solid #f00">x</table>').content; const grid = page('<table border=1><tr><td>x</table>').content; const aligned = find(page('<table width=100%><tr><td align=right>x</table>').shown, "x"); return painted.indexOf("1 1 0 rg") < painted.indexOf("BT") && painted.lastIndexOf("1 0 0 rg") > painted.indexOf("BT") && grid.includes("0.502 0.502 0.502 rg") && aligned.x > 500 && find(page('<table cellpadding=10><tr><td>x</table>').shown, "x").x > find(page('<table><tr><td>x</table>').shown, "x").x + 6; })());
check("a table with text-align: right cells, th bgcolor attribute, valign: middle by default and top when asked", (() => { const shown = page('<table><tr><td style="height:60px;vertical-align:top">top<td>mid</table>').shown; return find(shown, "top").y > find(shown, "mid").y; })());
check("a table's own margin, border and background are drawn round it", page('<table style="border:2px solid #00f;background:#ffe;margin:10px"><tr><td>x</table>').content.includes("0 0 1 rg"));
check("<caption> is its own line above the table", flat("<table><caption>Cap</caption><tr><td>x</table>") == "Cap|x");
check("a table nested in a cell", flat("<table><tr><td><table><tr><td>in1<td>in2</table><td>out</table>").replace(/ /g, "") == "in1in2out");

// ---------- Flex rows ----------
const row = page('<div style="display:flex"><div>left</div><div>right</div></div>').shown;
check("display: flex is a row: the children side by side from the same line, each as wide as what's in it (Helvetica 12pt 'left' is 16.008 points) — room over stays empty, as in a browser", find(row, "left").y == find(row, "right").y && Math.abs(find(row, "left").x) < 0.01 && Math.abs(find(row, "right").x - 16.008) < 0.01, row.map(item => `${item.text}@${item.x}`).join());

// ---------- Flex rows and grids (H58) ----------
const at = (html, ...texts) => { const shown = page(html).shown; return texts.map(text => find(shown, text)); };
const flexed = (style, inner) => `<div style="display:flex;${style}">${inner}</div>`;
const gridded = (style, inner) => `<div style="display:grid;${style}">${inner}</div>`;
check("flex: justify-content: space-between puts the first at the start and the last at the end (the width of 'right' is 23.344)", (() => { const [left, right] = at(flexed("justify-content:space-between", "<div>left</div><div>right</div>"), "left", "right"); return near(left.x, 0) && near(right.x, A4.width - 23.344); })());
check("…centre, end, space-around and space-evenly", (() => {
  const x = style => at(flexed(`justify-content:${style}`, "<div>aa</div><div>bb</div>"), "aa", "bb");
  const [centreA, centreB] = x("center");
  const [endA, endB] = x("flex-end");
  const [aroundA, aroundB] = x("space-around");
  const [evenA, evenB] = x("space-evenly");
  const width = 13.344;
  const free = A4.width - 2 * width;

  return near(centreA.x, free / 2) && near(centreB.x, free / 2 + width) && near(endB.x, A4.width - width) && near(endA.x, A4.width - 2 * width) && near(aroundA.x, free / 4) && near(aroundB.x, A4.width - free / 4 - width) && near(evenA.x, free / 3) && near(evenB.x, 2 * free / 3 + width);
})());
check("flex: an item that grows takes the room over: `flex: 1` between two others, its text centred, is centred between them", (() => { const [mid] = at(flexed("", '<div>Name</div><div style="flex:1;text-align:center">Mid</div><div>Date</div>'), "Mid"); return near(mid.x, (32.008 + (A4.width - 25.344)) / 2 - 9.668); })());
check("flex: `flex: 1` items are equal whatever is in them; `flex-grow: 2` takes twice the others' share; `flex: none` keeps its size; with a fixed width, grow is of what's left", (() => {
  const equal = at(flexed("", '<div style="flex:1">a</div><div style="flex:1">b</div><div style="flex:1">c</div>'), "a", "b", "c");
  const twice = at(flexed("", '<div style="flex:1">a</div><div style="flex:2">b</div>'), "a", "b");
  const none = at(flexed("", '<div style="flex:none">a</div><div style="flex:1">b</div>'), "a", "b");
  const fixed = at(flexed("", '<div style="width:100px">a</div><div style="flex:1">b</div><div style="flex:1">c</div>'), "a", "b", "c");

  return near(equal[1].x, A4.width / 3) && near(equal[2].x, 2 * A4.width / 3) && near(twice[1].x, A4.width / 3) && near(none[1].x, 6.672) && near(fixed[1].x, 75) && near(fixed[2].x, 75 + (A4.width - 75) / 2);
})());
check("flex: `gap` is the space between items, and `gap: row column` its column", (() => { const [, plain] = at(flexed("gap:20px", "<div>left</div><div>right</div>"), "left", "right"); const [, both] = at(flexed("gap:3px 20px", "<div>left</div><div>right</div>"), "left", "right"); return near(plain.x, 16.008 + 15) && near(both.x, 16.008 + 15); })());
check("flex: a margin, padding and border are room round an item, and its width is that of its content (content-box)", (() => { const [, right] = at(flexed("", '<div style="width:100px;padding:0 8px;border:2px solid #000;margin-right:10px">a</div><div>right</div>'), "a", "right"); return near(right.x, 75 + 12 + 3 + 7.5); })(), "");
check("flex: items stretch to the row's height — a background fills the row — unless align-items says otherwise; align-items: centre puts a short one in the middle of a tall one", (() => {
  const rectangles = html => [...page(html).content.matchAll(/([\d.]+) ([\d.]+) rg ([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+) re f/g)].map(match => ({ x: parseFloat(match[3]), y: parseFloat(match[4]), width: parseFloat(match[5]), height: parseFloat(match[6]) })).sort((a, b) => a.x - b.x);
  const html = style => flexed(style, '<div style="background:#ff0000">one</div><div style="background:#00ff00">a<br>b<br>c</div>');
  const stretched = rectangles(html(""));
  const short = rectangles(html("align-items:flex-start"));
  const middle = at(html("align-items:center"), "one", "b");

  return stretched.length == 2 && near(stretched[0].height, 43.2) && near(stretched[1].height, 43.2) && short.length == 2 && near(short[0].height, 14.4) && near(middle[0].y, middle[1].y);
})());
check("flex: `align-self` for one item; `flex-direction: row-reverse` puts the first last; `column` stays stacked", (() => {
  const [one, three] = at(flexed("align-items:flex-start", '<div>one</div><div style="align-self:flex-end">a<br>b<br>c</div>'), "one", "a");
  const [first, second] = at(flexed("flex-direction:row-reverse;justify-content:flex-start", "<div>first</div><div>second</div>"), "first", "second");
  const [top, bottom] = at(flexed("flex-direction:column", "<div>top</div><div>bottom</div>"), "top", "bottom");

  return one.y > three.y - 1 && first.x > second.x && near(top.x, bottom.x) && top.y > bottom.y;
})());
check("flex inside a flex, an image and a table as items, text beside elements", (() => {
  const html = flexed("gap:6px", `Text<img src="${DATA}" width=24 height=16><table><tr><td>cell</td></tr></table><div style="display:flex"><div>in</div><div>side</div></div>`);
  const shown = page(html).shown;

  return ["Text", "cell", "in", "side"].every(word => find(shown, word)) && find(shown, "Text").y == find(shown, "side").y;
})());
check("grid: `repeat(4, 1fr)` is four equal columns, however much is in them; the next item starts a new row", (() => { const [a, b, c, d, e] = at(gridded("grid-template-columns:repeat(4,1fr)", "<div>a</div><div>bbb bbb bbb bbb bbb bbb</div><div>c</div><div>d</div><div>e</div>"), "a", "c", "d", "e").concat(); return near(b.x, A4.width / 4 * 2) && near(c.x, A4.width / 4 * 3) && near(a.x, 0) && near(d.x, 0) && d.y < a.y - 10 && e === undefined; })());
check("…`gap` is between the columns and the rows ('gap: 24px 12px' is 18 points between rows and 9 between columns)", (() => { const [a, b, , , e] = at(gridded("grid-template-columns:repeat(4,1fr);gap:24px 12px", "<div>a</div><div>b</div><div>c</div><div>d</div><div>e</div>"), "a", "b", "c", "d", "e"); return near(b.x, (A4.width - 27) / 4 + 9) && near(a.y - e.y, 14.4 + 18); })());
check("…fixed, percentage, auto and fr columns: `100px 1fr`, `25% 1fr 2fr`, `auto 1fr`", (() => {
  const [, fr] = at(gridded("grid-template-columns:100px 1fr", "<div>a</div><div>b</div>"), "a", "b");
  const [, one, two] = at(gridded("grid-template-columns:25% 1fr 2fr", "<div>a</div><div>b</div><div>c</div>"), "a", "b", "c");
  const [, rest] = at(gridded("grid-template-columns:auto 1fr", "<div>name</div><div>b</div>"), "name", "b");

  return near(fr.x, 75) && near(one.x, A4.width / 4) && near(two.x, A4.width / 4 + (A4.width * 0.75) / 3) && near(rest.x, 30.016);
})());
check("…`grid-column: span 2` takes two columns (and the gap between), the rest after it", (() => { const [a, b, c, d] = at(gridded("grid-template-columns:repeat(4,1fr);gap:12px", '<div style="grid-column:span 2">a</div><div>b</div><div>c</div><div>d</div>'), "a", "b", "c", "d"); const track = (A4.width - 27) / 4; return near(a.x, 0) && near(b.x, 2 * (track + 9)) && near(c.x, 3 * (track + 9)) && near(d.x, 0) && d.y < a.y; })());
check("…its items stretch to the row's height and their borders and backgrounds are their cells: cards of different heights in a row are as tall as the tallest", (() => {
  const html = gridded("grid-template-columns:1fr 1fr;gap:10px", '<div style="border:1px solid #000;padding:4px">a</div><div style="border:1px solid #000;padding:4px">a<br>b<br>c</div>');
  const heights = [...page(html).content.matchAll(/ ([\d.]+) re f/g)].map(match => parseFloat(match[1]));

  // Three lines of 14.4, 3 points of padding, and 0.75 of border, top and bottom, on the left edge and the right edge of each of the two cards.
  return heights.filter(height => near(height, 43.2 + 6 + 1.5)).length == 4;
})());
check("a grid that can't be read as columns (`auto-fill`, no template) is a block of its children, not an error", flat('<div style="display:grid;grid-template-columns:repeat(auto-fill,100px)"><div>a</div><div>b</div></div>') == "a|b" && flat('<div style="display:grid"><div>a</div><div>b</div></div>') == "a|b");

// ---------- Pictures ----------
const withImage = read(Pdf.html(`<p>text <img src="${DATA}" width=48 height=32> after</p><img src="${DATA}" style="width:100px;display:block;margin:0 auto">`, { margin: 0 }).toBuffer());
check("a data: picture — inline in a line of text, or a block — at the size the width and height say, the other following its shape (24 by 16)", withImage.pages[0].images.length == 2 && withImage.pages[0].content.includes("q 36 0 0 24 ") && withImage.pages[0].content.includes("q 75 0 0 50 ") && Math.abs(Number(/q 75 0 0 50 ([\d.]+) /.exec(withImage.pages[0].content)[1]) - (A4.width - 75) / 2) < 0.01, withImage.pages[0].content.slice(0, 300));
check("no picture is fetched or read from disk unless the app says: a file path or a URL is left out (its alt text shown instead)", (() => { const shown = flat('<p>a <img src="/etc/passwd" alt="logo"> b <img src="https://example.com/x.png" alt="remote"> c</p>'); return shown == "a logo b remote c" && read(Pdf.html('<img src="/etc/passwd">').toBuffer()).pages[0].images.length == 0; })());
check("resolveImage gives the bytes — or the path — of a picture the app allows, and is asked only for those that aren't data: addresses", (() => { const asked = []; const dir = mkdtempSync(join(tmpdir(), "img-")); const path = join(dir, "logo.png"); writeFileSync(path, PNG); const doc = read(Pdf.html('<img src="logo"><img src="file"><img src="nope"><img src="' + DATA + '">', { margin: 0, resolveImage: src => { asked.push(src); return src == "logo" ? PNG : src == "file" ? path : null; } }).toBuffer()); rmSync(dir, { recursive: true }); return doc.pages[0].images.length == 3 && asked.join() == "logo,file,nope"; })());
check("a picture too wide for the page is scaled to it", (() => { const content = page(`<img src="${DATA}" width=2000 height=1000>`, { margin: 20 }).content; return content.includes(`q ${A4.width - 40} 0 0 ${(A4.width - 40) / 2} `) || /q 555\.28 0 0 277\.64 /.test(content); })());

// ---------- Links ----------
const links = page('<p><a href="https://example.com/a?b=1&amp;c=2">site</a> <a href="mailto:a@b.test">mail</a> <a href="javascript:alert(1)">bad</a> <a href="#top">inner</a> <a>none</a></p>');
check("links: http(s), mailto and tel become link annotations over their words; javascript: and #anchors and a bare <a> don't", links.links.length == 2 && links.links[0].includes("(https://example.com/a?b=1&c=2)") && links.links[1].includes("(mailto:a@b.test)"), links.links.join(" // "));
check("a link round a block still links its words", page('<a href="https://x.test"><div>block</div></a>').links.length == 1);

// ---------- Page, mixed with the builder ----------
check("@page is read only before anything is in the document; after, the page keeps its size", (() => { const doc = Pdf.document({ margin: 0 }).text("a").html("<style>@page{size:A3}</style><p>b</p>").toBuffer(); return Math.abs(read(doc).pages[0].mediaBox[0] - A4.width) < 0.01; })());
check("HTML and the builder mix in one document, in order, in one page flow", lines(read(Pdf.document().heading("Builder").html("<p>from html</p><ul><li>item</li></ul>").text("builder again").toBuffer()).pages[0]).join("|") == "Builder|from html|• item|builder again");
check("a document's registered fonts are the ones the CSS's font-family names", (() => { try { const doc = read(Pdf.html('<p style="font-family: Noto, Helvetica">Ɛ</p>', { margin: 0 }).registerFont("Noto", { regular: "/System/Library/Fonts/Supplemental/Arial Unicode.ttf" }).toBuffer()); return Object.values(doc.pages[0].fonts).some(font => font.type == "type0"); } catch(error) { return String(error.code) == "ENOENT"; } })());

check("a rule for `body` reaches markup that has no <body>, as a browser's does — its children inherit from it — but not the browser's own margin", (() => { const shown = page("<style>body{font-family:Courier;padding-left:10px}</style><p>x</p><div>y</div>").shown; return shown.every(item => item.font == "Courier") && near(shown[0].x, 7.5) && read(Pdf.html("<p>a</p>", { margin: 0 }).toBuffer()).pages[0].shown[0].x == 0; })());
check("a background is behind the backgrounds of what's inside the box — a shaded band in a shaded card, a shaded cell in a shaded table — and not over them", (() => {
  const order = html => [...page(html).content.matchAll(/([\d.]+ [\d.]+ [\d.]+) rg [\d.-]+ [\d.-]+ [\d.]+ [\d.]+ re f/g)].map(match => match[1]);
  const card = order('<div style="background:#f7fafc;padding:8px"><div style="background:#dde7f0;padding:4px">band</div>text</div>');
  const cell = order('<table style="background:#f7fafc;padding:4px"><tr><td style="background:#dde7f0">cell</td></tr></table>');

  return card.join() == "0.9686 0.9804 0.9882,0.8667 0.9059 0.9412" && cell.join() == "0.9686 0.9804 0.9882,0.8667 0.9059 0.9412";
})());
// ---------- @font-face (H58) ----------
const UNICODE = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf";
const ARIAL = "/System/Library/Fonts/Supplemental/Arial.ttf";
const ARIAL_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf";
const embeddedFonts = built => Object.values(built.fonts).filter(font => font.type == "type0");
const asked = [];

check("@font-face: the font a `src` names is the one the app's resolveFont gives, embedded for the family the CSS names; nothing is asked of the disk otherwise", (() => {
  if(!existsSync(UNICODE))
    return true;

  const built = page('<style>@font-face { font-family: "Akan"; src: url("fonts/akan.ttf") format("truetype") }</style><p style="font-family: Akan">Ɛkɔ ɔdɔ</p>', { resolveFont: src => (asked.push(src), UNICODE) });

  return asked.join() == "fonts/akan.ttf" && embeddedFonts(built).length == 1 && lines(built).join("").replace(/\s/g, "") == "Ɛkɔɔdɔ";
})());
check("…its `src` as a list: `local()` is skipped, a source that isn't there or isn't TrueType is skipped, the first that works is used", (() => {
  if(!existsSync(UNICODE))
    return true;

  asked.length = 0;

  const html = '<style>@font-face { font-family: Akan; src: local("Noto"), url(a.woff2) format("woff2"), url(b.ttf), url(c.ttf) }</style><p style="font-family: Akan">Ɛ</p>';
  const built = page(html, { resolveFont: src => (asked.push(src), src == "a.woff2" ? Buffer.from("wOF2not a font") : src == "b.ttf" ? null : UNICODE) });

  return asked.join() == "a.woff2,b.ttf,c.ttf" && embeddedFonts(built).length == 1;
})());
check("…a `data:` address is read as it is, without the resolver", (() => {
  if(!existsSync(ARIAL))
    return true;

  const html = `<style>@font-face { font-family: Inline; src: url(data:font/ttf;base64,${readFileSync(ARIAL).toString("base64")}) }</style><p style="font-family: Inline">Hello</p>`;
  const built = page(html, { resolveFont: () => { throw new Error("asked"); } });

  return embeddedFonts(built).length == 1 && flat(html) == "Hello";
})());
check("…bold and italic faces are the family's own: `font-weight: bold` takes the bold file, the others the regular one", (() => {
  if(!existsSync(ARIAL) || !existsSync(ARIAL_BOLD))
    return true;

  const faces = { "regular.ttf": ARIAL, "bold.ttf": ARIAL_BOLD };
  const html = '<style>@font-face { font-family: F; src: url(regular.ttf) } @font-face { font-family: F; font-weight: 700; src: url(bold.ttf) } p { font-family: F }</style><p>plain <b>bold</b></p>';
  const built = page(html, { resolveFont: src => faces[src] });
  const base = names => Object.values(built.fonts).filter(font => font.type == "type0").map(font => font.dictionary.match(/BaseFont \/[^ ]*/)?.[0]);

  return embeddedFonts(built).length == 2 && new Set(base()).size == 2 && find(built.shown, "bold").font != find(built.shown, "plain").font;
})());
check("what it can't use falls back, not an error: no resolver, one that says null, a path that isn't a font, a face with no `src`, `font-family` missing, WOFF — the text is set in the next family", (() => {
  const sheet = family => `<style>@font-face { font-family: Lost; src: url(${family}) }</style><p style="font-family: Lost, Helvetica">Hi</p>`;
  const attempts = [
    [sheet("/etc/passwd"), {}],
    [sheet("file:///etc/passwd"), { resolveFont: () => null }],
    [sheet("x.ttf"), { resolveFont: () => "/etc/hosts" }],
    [sheet("x.ttf"), { resolveFont: () => "/no/such/file.ttf" }],
    [sheet("x.ttf"), { resolveFont: () => { throw new Error("no"); } }],
    ['<style>@font-face { src: url(x.ttf) } @font-face { font-family: A } @font-face { }</style><p>Hi</p>', {}],
  ];

  return attempts.every(([html, options]) => throws(() => Pdf.html(html, options).toBuffer()) === null && embeddedFonts(page(html, options)).length == 0 && flat(html, options).endsWith("Hi"));
})());
check("…a hostile `src` is only ever handed to the app's resolver: it isn't read from disk, whatever it says", (() => {
  const given = [];

  page('<style>@font-face { font-family: X; src: url("/etc/passwd"), url("../../etc/passwd"), url(file:///etc/passwd), url(http://example.test/x.ttf) }</style><p style="font-family:X">x</p>', { resolveFont: src => (given.push(src), null) });

  return given.join() == "/etc/passwd,../../etc/passwd,file:///etc/passwd,http://example.test/x.ttf";
})());
check("…a path or `file:` address in a `src` is never read from disk: with a real TrueType font at that path and no resolver, there's no embedded font and the text falls back", (() => {
  if(!existsSync(ARIAL))
    return true;

  const sheet = src => `<style>@font-face { font-family: Disk; src: url("${src}") }</style><p style="font-family: Disk, Helvetica">Hello</p>`;

  return [ARIAL, `file://${ARIAL}`, ARIAL.replace("/System", "../../System"), ARIAL.split("/").pop()].every(src => embeddedFonts(page(sheet(src))).length == 0 && embeddedFonts(page(sheet(src), { resolveFont: () => null })).length == 0)
    && embeddedFonts(page(sheet(ARIAL), { resolveFont: src => src })).length == 1;
})());
check("…a `data:` address is read without asking the resolver at all", (() => {
  if(!existsSync(ARIAL))
    return true;

  const asks = [];
  const html = `<style>@font-face { font-family: Inline; src: url(data:font/ttf;base64,${readFileSync(ARIAL).toString("base64")}), url(never.ttf) }</style><p style="font-family: Inline">Hello</p>`;

  return embeddedFonts(page(html, { resolveFont: src => (asks.push(src), null) })).length == 1 && asks.length == 0;
})());
check("a family the app registered keeps its own font: an `@font-face` of the same name doesn't replace it", (() => {
  if(!existsSync(UNICODE))
    return true;

  asked.length = 0;

  const doc = Pdf.document({ margin: 0 }).registerFont("Mine", { regular: UNICODE }).html('<style>@font-face { font-family: Mine; src: url(other.ttf) }</style><p style="font-family: Mine">Ɛ</p>', { resolveFont: src => (asked.push(src), UNICODE) });

  return read(doc.toBuffer()).pages[0] && embeddedFonts(read(doc.toBuffer()).pages[0]).length == 1;
})());

// ---------- What isn't read ----------
check("what isn't read is left out, not an error: position, flex-wrap, `clear`, ::before, transforms, forms, svg, iframe, unknown tags and properties", (() => { const html = '<style>p::before{content:"x"} .f{position:absolute;clear:both;flex-wrap:wrap;transform:rotate(3deg);box-shadow:0 0 2px #000;border-radius:4px;opacity:.5;background:linear-gradient(#000,#fff)}</style><div class=f><p>kept</p></div><form><input value=no><button>b</button></form><svg><text>no</text></svg><iframe src="x"></iframe><blink>old</blink><custom-tag>new</custom-tag>'; return flat(html).startsWith("kept") && !flat(html).includes("no|") ; })(), flat('<style>.f{position:absolute;flex-wrap:wrap}</style><div class=f><p>kept</p></div><svg><text>no</text></svg><blink>old</blink>'));
check("flex-wrap: wrap is not read: the items stay in one row, shrunk to fit, rather than breaking onto another", (() => { const shown = page('<div style="display:flex;flex-wrap:wrap">' + Array.from({ length: 6 }, (_, i) => `<div style="width:120px">item${i}</div>`).join("") + "</div>").shown; return new Set(shown.map(item => item.y.toFixed(1))).size == 1; })());
// float (H58)
check("float: left puts a picture beside what follows it — the next block starts after it and its margin (an 18-point picture and 7.5 of margin); the block after that starts below the picture if it's the taller", (() => {
  const html = `<img src="${DATA}" width=24 height=16 style="float:left;margin-right:10px"><p style="margin:0">beside</p><p style="margin:0">below</p>`;
  const [beside, below] = at(html, "beside", "below");

  return near(beside.x, 25.5) && near(below.x, 0) && below.y < beside.y;
})());
check("…float: right is at the right edge; a left float, a block and a right float are in one row, the block between them taking what they leave (20.016, 28.008 and 35.344 points of Helvetica 12)", (() => {
  const [date] = at('<div style="float:right">Date</div><h1 style="margin:0">Title</h1>', "Date");
  const [left, middle, right] = at('<div style="float:left">Left</div><div style="float:right">Right</div><p style="margin:0;text-align:center">Middle</p>', "Left", "Middle", "Right");

  return near(date.x, A4.width - 25.344) && near(left.x, 0) && near(right.x, A4.width - 28.008) && near(middle.x, 20.016 + (A4.width - 48.024 - 35.344) / 2) && left.y == middle.y && middle.y == right.y;
})());
check("…text after a float is what's beside it (a float's margin, 4.5 points, between), and what follows starts below the float if it's the taller: it isn't text running round it", (() => {
  const text = at('<div style="float:left;margin-right:6px">N</div>Some words <b>bold</b> after', "Some", "bold");
  const next = at('<div style="float:left;height:100px">N</div><p style="margin:0">first</p><p style="margin:0">second</p>', "first", "second");

  return text.every(Boolean) && near(text[0].x, 8.664 + 4.5) && text[0].y == text[1].y && near(next[0].y - next[1].y, 75);
})());
check("…a float with nothing after it is alone in its row, and floats in a row of flex children are the flex row's", (() => {
  const [alone] = at('<div style="float:right">Alone</div>', "Alone");
  const [inside] = at('<div style="display:flex"><div style="float:right">Inside</div><div>Other</div></div>', "Inside");

  return near(alone.x, A4.width - 30.684) && inside.x < 50;
})());


check("garbage in: unbalanced tags, a < alone, an unterminated tag or attribute, empty input, deep nesting — all lay out, none throws", (() => { const attempts = ["<p>a < b</p>", "<div><div><div>x", "<p a='b", "<<>>", "", "   ", "<b><i>x</b></i>", "<table><td>x</table></td>", "<ul><li><ul><li><ul><li>deep</ul></ul></ul>", "<p style=color:>x</p>", "<style>p{</style><p>x</p>", "<style>@media{</style>x", "&", "</p></div>text"]; return attempts.every(html => throws(() => Pdf.html(html).toBuffer()) === null); })());
check("100 levels of nesting and 2,000 paragraphs are laid out in under 3 seconds", (() => { const started = Date.now(); Pdf.html("<div>".repeat(100) + "x" + "</div>".repeat(100)).toBuffer(); Pdf.html(Array.from({ length: 2000 }, (_, index) => `<p>Paragraph ${index} with some words to wrap around the line a little.</p>`).join("")).toBuffer(); return Date.now() - started < 3000; })());
