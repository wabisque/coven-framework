import type { PdfDocument, PdfHtmlOptions, PdfOptions } from "@coven-js/pdf";
import { Pdf } from "@coven-js/pdf";
import ViewManager from "#view/ViewManager";
import { viewApplication } from "#internal/view";

// The View facade (H51), as Laravel's: the views of the app that last registered ViewServiceProvider. `View.render("invoices.show", { invoice })` is the HTML of resources/views/invoices/show.mana,
// the data its props; `View.exists("invoices.show")` says whether there is one; `View.pdf("invoices.pdf", { invoice })` is that HTML laid out as a PDF (H59).
export default class View {
  static render(name: string, data: Readonly<Record<string, unknown>> = {}): Promise<string> {
    return viewApplication().make(ViewManager).render(name, data);
  }

  // A view as a PDF document (H59): the view rendered, its HTML given to `Pdf.html()` with the options — the document's, and `css`, `resolveImage` and `resolveFont`. The view should be the whole
  // page, `<html>` to `</html>`: its own `<style>` block and its `<title>` are read, and the `@page` rule sets the paper. A `<style scoped>` of a `.mana` file isn't in what Mana renders, so a
  // PDF's styles are in the view's own `<style>` in its template, in `style=""`, or in the `css` option. `return Response.download((await View.pdf("invoices.pdf", { invoice })).toBuffer(), "INV-1.pdf")`.
  static async pdf(name: string, data: Readonly<Record<string, unknown>> = {}, options: PdfOptions & PdfHtmlOptions = {}): Promise<PdfDocument> {
    return Pdf.html(await View.render(name, data), options);
  }

  static exists(name: string): boolean {
    return viewApplication().make(ViewManager).exists(name);
  }
}
