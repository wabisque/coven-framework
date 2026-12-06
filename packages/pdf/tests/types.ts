// What TypeScript makes of PDFs (H41): the document's options, runs and styles, a table's columns and rows, HTML's options. Checked by `tsc -p packages/pdf/tests`, never run.
import { Pdf } from "@coven-js/pdf";
import type { PdfColumn, PdfOptions } from "@coven-js/pdf";

interface Line {
  description: string;
  total: number;
}

export function pdfs(lines: Line[]) {
  const options: PdfOptions = { size: "A4", orientation: "landscape", margin: [20, 40], font: "Times", title: "Invoice", created: new Date() };
  // @ts-expect-error: paper is A3, A4, A5, B5, letter, legal, or [width, height].
  const badSize: PdfOptions = { size: "tabloid" };
  // @ts-expect-error: an orientation is portrait or landscape.
  const badSide: PdfOptions = { orientation: "sideways" };

  const columns: PdfColumn<Line>[] = [
    { header: "Item", key: "description" },
    { header: "Total", value: row => row.total, align: "right", width: "20%", format: value => String(value) },
  ];
  // @ts-expect-error: a column's alignment is left, right or centre.
  const badColumn: PdfColumn<Line> = { header: "A", align: "justify" };

  const pdf = Pdf.document(options)
    .heading("Invoice", 1)
    .text("Hello", { bold: true, colour: "#1F4E79", align: "justify" })
    .paragraph(["Total ", { text: "GHS 12", bold: true, link: "https://example.com" }])
    .list(["a", ["b ", { text: "c", italic: true }]], { ordered: true, start: 3 })
    .table({ columns, rows: lines, zebra: true, grid: false, header: true, width: "100%" })
    .box({ padding: 8, background: "#FFF2CC", border: { width: 1, colour: "#BF9000" } }, inner => inner.text("in a box"))
    .header("{page}")
    .footer({ text: (page, pages) => `${page}/${pages}`, align: "right" })
    .html("<p>hi</p>", { fontSize: 11, css: "p { color: red }", resolveImage: src => src == "logo" ? new Uint8Array(0) : null, resolveFont: src => src == "akan.ttf" ? "/fonts/akan.ttf" : src == "bold" ? new Uint8Array(0) : null })
    .registerFont("Noto", { regular: "noto.ttf", bold: { path: "bold.ttf" } }, { fallback: true });

  // @ts-expect-error: a heading's level is a number.
  pdf.heading("x", "one");
  // @ts-expect-error: text is a string.
  pdf.text(12);
  // @ts-expect-error: a picture is its bytes or its path.
  pdf.image(12);
  // @ts-expect-error: a font family needs a regular face.
  pdf.registerFont("X", { bold: "x.ttf" });

  return [pdf.toBuffer(), Pdf.html("<h1>x</h1>", { size: "A5", font: "Helvetica" }).toBuffer(), badSize, badSide, badColumn];
}
