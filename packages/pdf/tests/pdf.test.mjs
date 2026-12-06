// PDF documents (H41): the file's structure; text laid out — wrapped, aligned, broken into pages; the standard fonts' widths; headings, lists, rules, boxes, tables (their
// heading set again on each page) and running headers and footers; links; the document's properties; TrueType fonts embedded in part, with the characters the standard fonts lack;
// and pictures, JPEG and PNG. Each file read back by a reader written here, and, on a Mac, by the system's own.
import { execFileSync } from "node:child_process";
import { deflateSync, crc32, inflateSync } from "node:zlib";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { check } from "@coven-js/suite/check";

import { lines, read } from "./support/reader.mjs";

const { Pdf } = await import("@coven-js/pdf");
const throws = run => { try { run(); return null; } catch(error) { return error.message; } };
const created = new Date("2026-11-29T08:00:00Z");
const A4 = { width: 595.28, height: 841.89 };
const JPEG = Buffer.from("/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAGKADAAQAAAABAAAAEAAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgAEAAYAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMAAgICAgICAwICAwUDAwMFBgUFBQUGCAYGBgYGCAoICAgICAgKCgoKCgoKCgwMDAwMDA4ODg4ODw8PDw8PDw8PD//bAEMBAgICBAQEBwQEBxALCQsQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEP/dAAQAAv/aAAwDAQACEQMRAD8A+ANE+F/3f3X6V6/onwv+7+6/SvrrRPhf939x+lewaJ8L/u/uP0r+ys+8W9/fPxnwk8cvg98+RdE+F/3f3X6V1X/Cr/8Apl+lfeGifC8/L+5/Suq/4Vef+eP6V+R4zxb/AHj98/0O4a8cv9kj75//2Q==", "base64");

// A PNG made here: any size, colour type and bit depth, from raw scanlines (each given with its filter byte).
function png({ width, height, depth = 8, type = 6, scanlines, palette, transparency, interlace = 0 }) {
  const chunk = (kind, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(kind, 4, "latin1"); data.copy(out, 8); out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(kind), data])), 8 + data.length); return out; };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = depth; header[9] = type; header[12] = interlace;

  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), ...palette ? [chunk("PLTE", palette)] : [], ...transparency ? [chunk("tRNS", transparency)] : [], chunk("IDAT", deflateSync(Buffer.concat(scanlines))), chunk("IEND", Buffer.alloc(0))]);
}

// ---------- The file ----------
const small = Pdf.document({ title: "Invoice INV-0001 ɛ", author: "Ledger", subject: "Sales", keywords: ["a", "b"], created, creator: "Ledger API" });
small.text("Hello");
const file = small.toBuffer();
const doc = read(file);

check("the file is a PDF: its header, each object where the cross-reference table says, its trailer, its end", doc.problems.length == 0 && file.subarray(0, 8).toString() == "%PDF-1.7", doc.problems.join());
check("one A4 page, portrait, with a catalog and a page tree", doc.pages.length == 1 && Math.abs(doc.pages[0].mediaBox[0] - A4.width) < 0.01 && Math.abs(doc.pages[0].mediaBox[1] - A4.height) < 0.01 && /\/Type \/Catalog/.test(doc.objects.get(doc.root).dictionary), JSON.stringify(doc.pages[0]?.mediaBox));
check("the properties a viewer shows: title (UTF-16, so ɛ is kept), author, subject, keywords, creator, producer, when", doc.infoDictionary.includes("/Title <FEFF") && doc.infoDictionary.includes("025B") && doc.infoDictionary.includes("/Author <FEFF") && doc.infoDictionary.includes("/Creator <FEFF") && doc.infoDictionary.includes("/CreationDate (D:20261129080000Z)"), doc.infoDictionary);
check("the standard font Helvetica, named in the page, in WinAnsi, with no file embedded", /\/Subtype \/Type1 \/BaseFont \/Helvetica \/Encoding \/WinAnsiEncoding/.test(doc.pages[0].fonts.Helvetica.dictionary) && !doc.text.includes("FontFile"));
check("what was written is what's shown, at the margin: 48 points in, 48 down from the top (the baseline below its line's top)", lines(doc.pages[0]).join("|") == "Hello" && Math.abs(doc.pages[0].shown[0].x - 48) < 0.01 && doc.pages[0].shown[0].y < A4.height - 48 && doc.pages[0].shown[0].y > A4.height - 48 - 14, JSON.stringify(doc.pages[0].shown[0]));
check("a PDF with nothing added is one blank page", read(Pdf.document().toBuffer()).pages.length == 1);
check("it's deterministic: the same document, written twice, is the same bytes", Pdf.document({ created }).heading("A").text("B").toBuffer().equals(Pdf.document({ created }).heading("A").text("B").toBuffer()));

// ---------- Sizes, margins ----------
const sizes = [["A3", 841.89, 1190.55], ["A5", 419.53, 595.28], ["letter", 612, 792], ["legal", 612, 1008]].every(([name, width, height]) => { const [w, h] = read(Pdf.document({ size: name }).toBuffer()).pages[0].mediaBox; return Math.abs(w - width) < 0.01 && Math.abs(h - height) < 0.01; });
const landscape = read(Pdf.document({ size: "A4", orientation: "landscape" }).toBuffer()).pages[0].mediaBox;
const custom = read(Pdf.document({ size: [300, 400] }).toBuffer()).pages[0].mediaBox;
check("paper by name, on its side, or of a size given in points", sizes && Math.abs(landscape[0] - A4.height) < 0.01 && Math.abs(landscape[1] - A4.width) < 0.01 && custom.join() == "300,400");
const margins = read(Pdf.document({ margin: [20, 60] }).text("x").toBuffer()).pages[0].shown[0];
check("a margin given as [vertical, horizontal]", Math.abs(margins.x - 60) < 0.01 && margins.y > A4.height - 20 - 14, JSON.stringify(margins));

// ---------- Text ----------
const words = Array.from({ length: 120 }, (_, index) => `word${index}`).join(" ");
const wrapped = read(Pdf.document().text(words, { size: 10 }).toBuffer()).pages[0];
const rows = lines(wrapped);
check("text is wrapped to the width between the margins, at word boundaries", rows.length > 4 && rows.join(" ") == words && wrapped.shown.every(item => item.x >= 47.99 && item.x < A4.width - 48), rows.length + " lines");
const tall = read(Pdf.document().text(Array.from({ length: 200 }, (_, index) => `Line ${index}`).join("\n")).toBuffer());
check("a paragraph too long for a page goes on to the next, between lines: no line below the bottom margin, none lost", tall.pages.length >= 4 && tall.pages.every(page => page.shown.every(item => item.y >= 48 - 1)) && tall.pages.flatMap(page => lines(page)).join("|") == Array.from({ length: 200 }, (_, index) => `Line ${index}`).join("|"), tall.pages.length + " pages");
const newlines = lines(read(Pdf.document().text("one\ntwo\n\nfour").toBuffer()).pages[0]);
check("a \n is a line break, and a blank line is kept", newlines.join("|") == "one|two|four" && read(Pdf.document().text("one\ntwo\n\nfour").toBuffer()).pages[0].shown[2].y < read(Pdf.document().text("one\ntwo\n\nfour").toBuffer()).pages[0].shown[1].y - 20);
const long = read(Pdf.document().text("x".repeat(300)).toBuffer()).pages[0];
check("a word wider than the line is broken where it must be", long.shown.length >= 2 && long.shown.map(item => item.text).join("") == "x".repeat(300));

// Alignment from known widths: Helvetica's H 722, e 556, l 222, l 222, o 556 = 2278 thousandths.
const widthOfHello = size => 2.278 * size;
const aligned = align => read(Pdf.document({ margin: 50 }).text("Hello", { size: 12, align }).toBuffer()).pages[0].shown[0].x;
check("Helvetica's widths: a right-aligned word ends at the margin, a centred one is in the middle", Math.abs(aligned("right") - (A4.width - 50 - widthOfHello(12))) < 0.01 && Math.abs(aligned("centre") - (50 + (A4.width - 100 - widthOfHello(12)) / 2)) < 0.01 && aligned("left") == 50, [aligned("right"), aligned("centre")].join());
const sentence = "aaa bbb ccc ddd eee fff ggg hhh iii jjj kkk lll mmm nnn ooo ppp qqq rrr sss ttt uuu vvv www xxx yyy zzz aaa bbb ccc ddd eee fff ggg hhh iii jjj";
const rightEdges = align => { const page = read(Pdf.document({ margin: 50 }).text(sentence, { align }).toBuffer()).pages[0]; const byLine = Map.groupBy(page.shown, item => Math.round(item.y)); return [...byLine.values()].map(items => items.sort((a, b) => a.x - b.x).at(-1).x); };
const leftEdges = rightEdges("left");
const justEdges = rightEdges("justify");
check("justified: each line but the last is stretched — its last word starts further right than when left-aligned — and the last line is left alone", justEdges.length == leftEdges.length && justEdges.slice(0, -1).every((edge, index) => edge > leftEdges[index] + 0.5) && Math.abs(justEdges.at(-1) - leftEdges.at(-1)) < 0.01, `${justEdges.map(Math.round)} vs ${leftEdges.map(Math.round)}`);
const sized = read(Pdf.document().text("a", { size: 20, bold: true, italic: true, font: "Times" }).toBuffer()).pages[0];
check("bold, italic, size and family choose the font: Times-BoldItalic at 20", sized.shown[0].font == "Times-BoldItalic" && sized.shown[0].size == 20 && Object.keys(sized.fonts).join() == "Times-BoldItalic");
check("Helvetica's Oblique, Courier's Bold: the right standard names", Object.keys(read(Pdf.document().text("a", { italic: true }).text("b", { font: "Courier", bold: true }).text("c", { font: "serif" }).text("d", { font: "monospace" }).text("e", { font: "Arial", bold: true, italic: true }).toBuffer()).pages[0].fonts).sort().join() == "Courier-Bold,Courier,Helvetica-BoldOblique,Helvetica-Oblique,Times-Roman".split(",").sort().join());
check("WinAnsi: accents, the euro and curly quotes are shown; what it hasn't is a question mark", lines(read(Pdf.document().text("café €5 “quoted” — naïve ɛ").toBuffer()).pages[0]).join("|").replace(/ /g, "") == "café€5“quoted”—naïve?".replace(/ /g, ""));
check("a colour is set before its text: 1F4E79 is 0.1216 0.3059 0.4745", read(Pdf.document().text("c", { colour: "#1F4E79" }).toBuffer()).pages[0].content.includes("0.1216 0.3059 0.4745 rg") && read(Pdf.document().text("c", { colour: "navy" }).toBuffer()).pages[0].content.includes("0 0 0.502 rg"));
check("a link: its words underlined, and an annotation over them with the address (non-ASCII percent-encoded, parentheses escaped)", (() => { const page = read(Pdf.document().paragraph(["See ", { text: "the site", link: "https://example.com/a b(1)/é" }]).toBuffer()).pages[0]; return page.links.length == 1 && page.links[0].includes("/Subtype /Link") && page.links[0].includes("(https://example.com/a%20b\\(1\\)/%C3%A9)") && page.links[0].includes("/Rect ["); })());

// ---------- Blocks ----------
const blocks = read(Pdf.document().heading("Title").heading("Sub", 2).text("body").rule().space(30).text("after").toBuffer()).pages[0];
check("headings are bold and larger the higher their level; a rule is a thin filled rectangle; space is space", blocks.shown[0].size == 22 && blocks.shown[1].size == 18 && blocks.shown[0].font == "Helvetica-Bold" && blocks.shown[2].size == 10 && /rg [\d.]+ [\d.]+ [\d.]+ 0.75 re f/.test(blocks.content) && blocks.shown[3].y < blocks.shown[2].y - 30 - 12, blocks.shown.map(item => item.size + "@" + item.y).join());
const list = lines(read(Pdf.document().list(["one", "two"]).list(["a", "b", "c"], { ordered: true, start: 3 }).toBuffer()).pages[0]);
check("lists: a bullet or a number before each item, which is indented", list.join("|") == "• one|• two|3. a|4. b|5. c" || list.join("|").replace(/ /g, "") == "•one|•two|3.a|4.b|5.c".replace(/ /g, ""), list.join("|"));
const boxed = read(Pdf.document().box({ padding: 10, background: "#FFF2CC", border: { width: 1, colour: "#BF9000" } }, inner => inner.text("inside")).toBuffer()).pages[0];
check("a box: its background under its text and its border over, the text inset by its padding and border", boxed.content.indexOf("1 0.9490 0.8 rg") < boxed.content.indexOf("BT") && boxed.content.lastIndexOf("0.749 0.5647 0 rg") > boxed.content.indexOf("BT") && Math.abs(boxed.shown[0].x - 59) < 0.01, boxed.shown[0].x);
const margins2 = read(Pdf.document().text("a", { margin: { bottom: 20 } }).text("b", { margin: { top: 5 } }).toBuffer()).pages[0];
check("margins collapse: the gap between two paragraphs is the larger of the one under and the one over (20), not their sum", Math.abs(margins2.shown[0].y - margins2.shown[1].y - (13 + 20)) < 0.01, margins2.shown[0].y - margins2.shown[1].y);
check("a page break starts a new page; one at the end leaves no blank page", read(Pdf.document().text("one").pageBreak().text("two").toBuffer()).pages.length == 2 && read(Pdf.document().text("one").pageBreak().toBuffer()).pages.length == 1);

// ---------- Headers and footers ----------
const running = read(Pdf.document().header("Mensah & Sons").footer("Page {page} of {pages}").text("a").pageBreak().text("b").pageBreak().text("c").toBuffer());
check("a header and a footer on each page, {page} and {pages} filled in, the header above the margin and the footer below it", running.pages.length == 3 && running.pages.every((page, index) => lines(page).includes(`Page ${index + 1} of 3`) || lines(page).join("|").includes(`Page|${index + 1}|of|3`)) && running.pages.every(page => page.shown.some(item => item.y > A4.height - 48) && page.shown.some(item => item.y < 48)), running.pages.map(page => lines(page).join("|")).join(" // "));
const functional = read(Pdf.document().footer({ text: (page, pages) => `${page}/${pages}`, align: "right", size: 8, colour: "#999999" }).text("a").pageBreak().text("b").toBuffer());
check("…or a function of them, aligned, sized and coloured", lines(functional.pages[1]).includes("2/2") && functional.pages[1].shown.find(item => item.text == "2/2").size == 8 && functional.pages[0].content.includes("0.6 0.6 0.6 rg"));

// ---------- Tables ----------
const rowsOf = count => Array.from({ length: count }, (_, index) => ({ number: `INV-${String(index + 1).padStart(4, "0")}`, total: 100 + index }));
const columns = [{ header: "Number", key: "number" }, { header: "Total", key: "total", width: 80, format: value => value.toFixed(2) }];
const table = read(Pdf.document().table({ columns, rows: rowsOf(3) }).toBuffer()).pages[0];
check("a table: the headings bold, a row of cells for each, a numeric column aligned right (its heading too), a column of fixed width", lines(table).join("|").replace(/ /g, "") == "NumberTotal|INV-0001100.00|INV-0002101.00|INV-0003102.00".replace(/ /g, "") && table.shown.find(item => item.text == "Number").font == "Helvetica-Bold" && table.shown.find(item => item.text == "Total").x > 400 && Math.abs(table.shown.find(item => item.text == "100.00").x + 3.89 - table.shown.find(item => item.text == "Total").x - 17.45 + 0) < 40, JSON.stringify(table.shown.map(item => [item.text, Math.round(item.x)])));
const long2 = read(Pdf.document().table({ columns, rows: rowsOf(120) }).toBuffer());
check("a table longer than a page runs on to the next, its heading row set again at the top of each, no row split, none lost", long2.pages.length >= 3 && long2.pages.every(page => lines(page).some(row => row.replace(/ /g, "").startsWith("NumberTotal"))) && long2.pages.flatMap(page => lines(page)).filter(row => row.startsWith("INV-")).length == 120 && long2.pages.every(page => page.shown.every(item => item.y >= 47)), long2.pages.length + " pages");
const headless = read(Pdf.document().table({ columns, rows: rowsOf(2), header: false }).toBuffer()).pages[0];
check("header: false leaves the headings out; grid: false the lines; zebra shades alternate rows", lines(headless).length == 2 && !read(Pdf.document().table({ columns, rows: rowsOf(2), grid: false }).toBuffer()).pages[0].content.includes("0.7843 0.7843 0.7843 rg") && read(Pdf.document().table({ columns, rows: rowsOf(4), zebra: "#EEEEFF" }).toBuffer()).pages[0].content.includes("0.9333 0.9333 1 rg"));
const percent = read(Pdf.document({ margin: 50 }).table({ columns: [{ header: "A", key: "a", width: "25%" }, { header: "B", key: "b" }], rows: [{ a: "x", b: "y" }], padding: 0 }).toBuffer()).pages[0];
const contentWidth = A4.width - 100;
check("a column's width as a percentage of the table: the second column starts a quarter in", Math.abs(percent.shown.find(item => item.text == "B").x - (50 + contentWidth * 0.25)) < 0.01, percent.shown.map(item => item.x).join());
const generated = read(Pdf.document().table({ columns: [{ header: "N", key: "n" }], rows: (function*() { yield { n: 1 }; yield { n: 2 }; })() }).toBuffer()).pages[0];
check("rows may be any iterable, a generator too", lines(generated).join("|") == "N|1|2");
check("a Date in a cell is its day; null is nothing; a column's value() and format()", lines(read(Pdf.document().table({ columns: [{ header: "D", key: "d" }, { header: "V", value: row => row.v * 2, format: value => `#${value}` }], rows: [{ d: new Date("2026-11-02T10:00:00Z"), v: 4 }, { d: null, v: 5 }] }).toBuffer()).pages[0]).join("|").replace(/ /g, "") == "DV|2026-11-02#8|#10".replace(/ /g, ""));

// ---------- Fonts ----------
const FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf";

if(existsSync(FONT)) {
  const embedded = Pdf.document().registerFont("Unicode", { regular: FONT }, { fallback: true });

  embedded.text("Ɛkow Ɔdo Ŋ — and plain text").text("Set in it: Ɛkow", { font: "Unicode", size: 14 });
  const font = read(embedded.toBuffer());
  const page = font.pages[0];
  const type0 = Object.values(page.fonts).find(each => each.type == "type0");
  check("a TrueType family registered as the fallback sets what the standard fonts lack, in the same line: the text reads back through the font's own map", !!type0 && lines(page).join("|").replace(/ /g, "").includes("ƐkowƆdoŊ—andplaintext".replace(/ /g, "")) && lines(page).join("|").includes("Set in it:"), lines(page).join("|"));
  check("…embedded as a composite font, Identity-H, with its widths, its descriptor and a subset of the file — a few kilobytes of a font of megabytes", /\/Encoding \/Identity-H/.test(type0.dictionary) && font.text.includes("/CIDFontType2") && font.text.includes("/FontFile2") && font.text.includes("/W [") && embedded.toBuffer().length < 80_000, String(embedded.toBuffer().length));
  const file2 = [...font.objects.values()].find(object => /\/Length1 \d+/.test(object.dictionary)).data;
  const tables = Array.from({ length: file2.readUInt16BE(4) }, (_, index) => file2.subarray(12 + index * 16, 16 + index * 16).toString("latin1"));
  let sum = 0;
  for(let at = 0; at + 4 <= file2.length; at += 4) sum = (sum + file2.readUInt32BE(at)) >>> 0;
  check("the font file is a TrueType font: its tables, and its checksum adjusted to what the specification says (0xB1B0AFBA)", file2.readUInt32BE(0) == 0x00010000 && ["glyf", "head", "hhea", "hmtx", "loca", "maxp"].every(name => tables.includes(name)) && (sum + (file2.length % 4 ? 0 : 0)) % 2 ** 32 == 0xb1b0afba, tables.join() + " " + sum.toString(16));
  const without = read(Pdf.document().registerFont("Unicode", { regular: FONT }).text("Plain only").toBuffer());
  check("a family registered but not used by a document puts no font in it", !without.text.includes("CIDFontType2") && !without.text.includes("FontFile2"));
  check("the family can be asked for by name, in any case, as a list with a fallback after it", Object.values(read(Pdf.document().registerFont("Noto Sans", { regular: FONT }).text("Ɛ", { font: "NOTO sans" }).toBuffer()).pages[0].fonts).some(each => each.type == "type0"));
}

check("a font that isn't a TrueType file, or is OpenType with PostScript outlines, is refused with what to do", throws(() => Pdf.document().registerFont("X", { regular: Buffer.from("not a font at all") })).startsWith("That isn't a TrueType font file") && throws(() => Pdf.document().registerFont("X", { regular: Buffer.concat([Buffer.from("OTTO"), Buffer.alloc(100)]) })).includes("PostScript (CFF) outlines"));
check("a font family with no regular face is refused", throws(() => Pdf.document().registerFont("X", { bold: Buffer.alloc(10) })) !== null);

// ---------- Images ----------
const rgba = png({ width: 4, height: 2, scanlines: [0, 1].map(row => Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: 4 }, (_, x) => [x * 60, row * 100, 50, x == 0 ? 0 : 255]).flat())])) });
const withImages = read(Pdf.document().image(JPEG, { width: 100 }).image(rgba, { width: 40, align: "right" }).toBuffer());
const imagePage = withImages.pages[0];
check("a JPEG goes in as it is (DCTDecode), a PNG as its pixels with its transparency a soft mask; each drawn at its size, the JPEG's height by its shape (24 by 16)", imagePage.images.length == 2 && withImages.objects.get(imagePage.images[0].id).dictionary.includes("/Filter /DCTDecode") && withImages.objects.get(imagePage.images[0].id).dictionary.includes("/Width 24 /Height 16") && withImages.objects.get(imagePage.images[1].id).dictionary.includes("/SMask") && imagePage.content.includes("q 100 0 0 66.667") && imagePage.content.includes("q 40 0 0 20"), imagePage.content.slice(0, 200));
check("a right-aligned image ends at the right margin", (() => { const match = /q 40 0 0 20 ([\d.]+) /.exec(imagePage.content); return Math.abs(Number(match[1]) + 40 - (A4.width - 48)) < 0.01; })());
const gray = png({ width: 2, height: 2, type: 0, scanlines: [Buffer.from([0, 0, 255]), Buffer.from([0, 128, 64])] });
const palette = png({ width: 2, height: 1, type: 3, depth: 8, palette: Buffer.from([255, 0, 0, 0, 0, 255]), transparency: Buffer.from([255, 0]), scanlines: [Buffer.from([0, 0, 1])] });
const sixteen = png({ width: 1, height: 1, type: 2, depth: 16, scanlines: [Buffer.from([0, 0xff, 0xff, 0x80, 0x00, 0x00, 0xff])] });
const filtered = png({ width: 3, height: 2, type: 0, scanlines: [Buffer.from([1, 10, 5, 5]), Buffer.from([2, 1, 1, 1])] });
const readImage = bytes => { const parsed = read(Pdf.document().image(bytes, { width: 10 }).toBuffer()); const id = parsed.pages[0].images[0].id; return { parsed, dictionary: parsed.objects.get(id).dictionary, data: parsed.objects.get(id).data }; };
check("PNG colour types: grey as DeviceGray, a palette as Indexed with its alpha a mask, 16 bits cut to 8", readImage(gray).dictionary.includes("/DeviceGray") && readImage(gray).data.equals(Buffer.from([0, 255, 128, 64])) && readImage(palette).dictionary.includes("/Indexed /DeviceRGB 1 <FF00000000FF>") && readImage(palette).dictionary.includes("/SMask") && readImage(sixteen).data.equals(Buffer.from([255, 128, 0])), "");
check("PNG scanline filters are undone: Sub and Up", readImage(filtered).data.equals(Buffer.from([10, 15, 20, 11, 16, 21])), [...readImage(filtered).data].join());
check("an interlaced PNG, a damaged one, and what isn't a picture, are refused, saying what to do", throws(() => Pdf.document().image(png({ width: 1, height: 1, scanlines: [Buffer.from([0, 0, 0, 0, 0])], interlace: 1 }))).includes("save it without interlacing") && throws(() => Pdf.document().image(Buffer.from("GIF89a....."))).startsWith("That image isn't a JPEG or a PNG") && throws(() => Pdf.document().image(rgba.subarray(0, 40))) !== null);
check("an image that doesn't fit what's left of a page goes on to the next", read(Pdf.document().text("a").space(700).image(JPEG, { width: 200 }).toBuffer()).pages.length == 2);

// ---------- In the system's own reader ----------
if(process.platform == "darwin" && existsSync("/usr/bin/sips")) {
  const dir = await mkdtemp(join(tmpdir(), "pdf-"));
  const mixed = Pdf.document({ title: "Reader" }).heading("Rendered by the system").table({ columns, rows: rowsOf(5), zebra: true }).image(JPEG, { width: 80 });
  await mixed.save(join(dir, "a.pdf"));
  let rendered = "";
  try { execFileSync("/usr/bin/sips", ["-s", "format", "png", join(dir, "a.pdf"), "--out", join(dir, "a.png")], { stdio: "pipe" }); rendered = (await readFile(join(dir, "a.png"))).subarray(0, 4).toString("latin1"); } catch(error) { rendered = String(error.stderr); }
  check("the system's own PDF reader opens the file and draws it (macOS)", rendered.includes("PNG"), rendered);
  await rm(dir, { recursive: true });
}

// ---------- Saved ----------
const dir = await mkdtemp(join(tmpdir(), "pdf-"));
await small.save(join(dir, "a.pdf"));
check("save() writes the file", (await readFile(join(dir, "a.pdf"))).equals(small.toBuffer()));
await rm(dir, { recursive: true });
