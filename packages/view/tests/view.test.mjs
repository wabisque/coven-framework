// Views (H51): Mana templates rendered on the server — a `.mana` file's script, template and parts, the data as props, the facade, the helper and its response — with no browser in the process.
import { fileURLToPath } from "node:url";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { View, ViewManager, ViewServiceProvider, view, pdf } = await import("@coven-js/view");
const { PdfDocument } = await import("@coven-js/pdf");
const { lines, read } = await import("../../pdf/tests/support/reader.mjs");

const failure = async run => {
  try {
    await run();
    return null;
  } catch(error) {
    return error;
  }
};
const basePath = fileURLToPath(new URL("./fixtures/app/", import.meta.url));
const app = new Application({ basePath, providers: [ViewServiceProvider], config: {} });

console.warn = () => {};
await app.boot();

check("a view is found by its name, written with dots or slashes", View.exists("invoices.show") && View.exists("invoices/show") && View.exists("plain") && !View.exists("invoices.missing"));
check("a name that goes up a folder, or isn't a name, is an error", (await failure(() => View.render("../secrets")))?.message.includes("isn't a view's name") && (await failure(() => View.render("a b")))?.message.includes("isn't a view's name"));
check("a view that's not there is an error saying where to add it", (await failure(() => View.render("nothing.here")))?.message.startsWith(`There's no view named "nothing.here": add `));

const html = await View.render("invoices.show", { number: "INV-<7>", paid: false, amount: 12.5, lines: ["Desk", "Chair"], status: "open" });

check("a .mana view: its template with its data as props, escaped, its components, m-if and m-for", html.includes("<h1") && html.includes("Invoice INV-&lt;7&gt;") && html.includes("Due: 12.50") && /<li[^>]*>Desk<\/li><li[^>]*>Chair<\/li>/.test(html) && /<b [^>]*class="badge"[^>]*>open<\/b>/.test(html), html);
check("…its scoped style's mark is on its elements", /<h1 data-m-[0-9a-f]+/.test(html), html);
check("…and no browser was left in the process", typeof document == "undefined" && typeof window == "undefined");
check("a .ts view: a component's default export", await View.render("plain", { who: "Ama" }) == "<p>Hello Ama</p>");

const response = await view("plain", { who: "Kofi" }, 201);

check("view(): a response of the HTML, with the status", response.status() == 201 && Reflect.get(response, "body") == "<p>Hello Kofi</p>" && String(response.header("content-type")).startsWith("text/html"), String(response.status()));
check("the manager is the app's one", app.make(ViewManager) === app.make(ViewManager) && app.make(ViewManager).path == `${basePath}resources/views`);

// A view as a PDF (H59)
const invoice = { number: "INV-7", date: "6 Dec", lines: [{ name: "Desk", amount: 12.5 }, { name: "Chair", amount: 40 }] };
const pdfDocument = await View.pdf("invoices.pdf", invoice, { margin: 0 });
const first = read(pdfDocument.toBuffer()).pages[0];
const spot = text => first.shown.find(item => item.text == text);

check("View.pdf is the view laid out as a PDF: a PdfDocument whose bytes are a PDF, with the view's text, its <title>, and the data as the view's props", pdfDocument instanceof PdfDocument && pdfDocument.toBuffer().subarray(0, 5).toString() == "%PDF-" && lines(first).join("|") == "6 Dec|Invoice INV-7|Item Amount|Desk 12.50|Chair 40.00" && read(pdfDocument.toBuffer()).infoDictionary.includes("/Title <FEFF"), lines(first).join("|"));
check("…the <style> in the view's template is read: `justify-content: space-between` puts the date at the right edge (the page's 595.28 less the body's 6), the heading cells are shaded, the rule under the heading is drawn", Math.abs(spot("Dec").x + 19.58 - (595.28 - 6)) < 0.5 && spot("Invoice").x == 6 && first.content.includes("0.9333 0.9333 0.9333 rg") && first.content.includes("0.2 0.2 0.2 rg 6 "));
check("…its options are Pdf.html's: a margin moves the page's content, and the `css` option comes after the view's own style", await (async () => {
  const padded = read((await View.pdf("invoices.pdf", invoice, { margin: 36 })).toBuffer()).pages[0];
  const painted = read((await View.pdf("invoices.pdf", invoice, { margin: 0, css: "th { background: #ff0000 }" })).toBuffer()).pages[0];

  return padded.shown.find(item => item.text == "Invoice").x == 42 && painted.content.includes("1 0 0 rg") && !painted.content.includes("0.9333 0.9333 0.9333 rg");
})());
check("…a `<style scoped>` of a .mana file isn't in what Mana renders, so it doesn't reach the PDF: invoices.show's `h1 { color: red }` leaves the heading black — style a PDF's view in its own <style>, `style=\"\"`, or the css option", await (async () => {
  const shown = read((await View.pdf("invoices.show", { number: "7", paid: false, amount: 12.5, lines: ["Desk"], status: "open" }, { margin: 0 })).toBuffer()).pages[0];

  return shown.content.includes("Tf 0 0 0 rg") && !shown.content.includes("1 0 0 rg");
})());
check("…a view that isn't there is the same error View.render gives", (await failure(() => View.pdf("nothing.here")))?.message.startsWith(`There's no view named "nothing.here": add `));

// pdf(), the response (H60)
const header = (response, name) => String(response.header(name));
const bytes = response => Buffer.from(Reflect.get(response, "body"));
const shown = await pdf("invoices.pdf", invoice, { margin: 0, filename: "INV-7.pdf" });
const saved = await pdf("invoices.pdf", invoice, { inline: false, filename: "Ama's \"7\"\r\nX: y.pdf" });
const bare = await pdf("invoices.pdf", invoice);

check("pdf() is a response of the view's PDF: 200, application/pdf, the bytes of View.pdf (its options passed through), shown in the browser under its filename, not kept by a shared cache", shown.status() == 200 && header(shown, "content-type") == "application/pdf" && bytes(shown).subarray(0, 5).toString() == "%PDF-" && lines(read(bytes(shown)).pages[0]).join("|") == lines(first).join("|") && Math.abs(read(bytes(shown)).pages[0].shown.find(item => item.text == "Invoice").x - 6) < 0.01 && header(shown, "content-disposition").startsWith('inline; filename="INV-7.pdf"') && header(shown, "cache-control") == "private, no-cache" && header(shown, "x-content-type-options") == "nosniff", header(shown, "content-disposition"));
check("…`inline: false` is a download, a filename with a quote or a line break can't end the header, `document.pdf` is the name unless one is given, and filename and inline aren't passed on to the PDF", header(saved, "content-disposition").startsWith("attachment; filename=") && !/[\r\n]/.test(header(saved, "content-disposition")) && header(bare, "content-disposition").startsWith('inline; filename="document.pdf"') && bytes(saved).subarray(0, 5).toString() == "%PDF-", header(saved, "content-disposition"));
check("…a view that isn't there is the error View.render gives", (await failure(() => pdf("nothing.here")))?.message.startsWith(`There's no view named "nothing.here": add `));
