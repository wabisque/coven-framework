import type { PdfHtmlOptions, PdfOptions } from "#pdf";
import PdfDocument from "#pdf/PdfDocument";

// PDF documents (H41), written by Coven itself with nothing installed: `Pdf.document()` is a builder — headings, paragraphs, lists, tables, rules, images, headers and footers,
// laid out and broken into pages — and `Pdf.html()` a page from HTML and CSS, for the subset of both a document needs.
//
//   const pdf = Pdf.document({ size: "A4", title: "Invoice INV-0001" });
//   pdf.heading("Invoice INV-0001").text("Accra Wholesale").table({ columns, rows });
//   return Response.download(pdf.toBuffer(), "INV-0001.pdf");
export default class Pdf {
  static document(options: PdfOptions = {}): PdfDocument {
    return new PdfDocument(options);
  }

  // A document from HTML and CSS: `Pdf.html("<h1>Invoice</h1><table>…</table>", { css: "body { font-family: serif }" })`. Its `@page` sets the paper and margins, its `<title>` the title.
  static html(markup: string, options: PdfOptions & PdfHtmlOptions = {}): PdfDocument {
    return new PdfDocument(options).html(markup, options);
  }
}
