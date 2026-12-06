import type { PdfHtmlOptions, PdfOptions } from "@coven-js/pdf";
import { Response } from "@coven-js/http";
import View from "#view/View";

// A page from a view (H51), as Laravel's `view()`: the HTML of `resources/views/invoices/show.mana`, given the data as its props, as a response a controller can return —
// `return view("invoices.show", { invoice })`.
export async function view(name: string, data: Readonly<Record<string, unknown>> = {}, status = 200): Promise<Response> {
  return Response.make(await View.render(name, data), status);
}

// A PDF from a view as a response a controller can return (H60), beside `view()`: `return pdf("invoices.pdf", { invoice }, { filename: "INV-7.pdf" })`. The view is laid out by `View.pdf()`, whose
// options it takes; `filename` (`document.pdf` unless said) is the name it's saved under, and it's shown in the browser, as `Response.file()` is, unless `inline: false` makes it a download.
export async function pdf(name: string, data: Readonly<Record<string, unknown>> = {}, options: PdfOptions & PdfHtmlOptions & { readonly filename?: string; readonly inline?: boolean } = {}): Promise<Response> {
  const { filename, inline, ...rest } = options;

  return Response.download((await View.pdf(name, data, rest)).toBuffer(), filename ?? "document.pdf", { type: "application/pdf", inline: inline ?? true });
}
