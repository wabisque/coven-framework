// What TypeScript makes of views (H51): `view()` gives a response, and View renders a string. Checked by `tsc -p packages/view/tests`, never run.
import type { Response } from "@coven-js/http";
import type { PdfDocument } from "@coven-js/pdf";
import { View, pdf, view } from "@coven-js/view";

const page: Promise<Response> = view("invoices.show", { invoice: 1 }, 200);
const html: Promise<string> = View.render("invoices.show");
const there: boolean = View.exists("invoices.show");
const document: Promise<PdfDocument> = View.pdf("invoices.pdf", { invoice: 1 }, { margin: 0, css: "p { color: red }", resolveFont: () => null });

// @ts-expect-error: a PDF option is a known one.
void View.pdf("invoices.pdf", {}, { colour: 1 });

const download: Promise<Response> = pdf("invoices.pdf", { invoice: 1 }, { margin: 0, filename: "INV-1.pdf", inline: false, css: "p { color: red }" });

// @ts-expect-error: filename is a string.
void pdf("invoices.pdf", {}, { filename: 7 });

void [page, html, there, document, download];
