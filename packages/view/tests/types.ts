// What TypeScript makes of views (H51): `view()` gives a response, and View renders a string. Checked by `tsc -p packages/view/tests`, never run.
import type { Response } from "@coven-js/http";
import { View, view } from "@coven-js/view";

const page: Promise<Response> = view("invoices.show", { invoice: 1 }, 200);
const html: Promise<string> = View.render("invoices.show");
const there: boolean = View.exists("invoices.show");

void [page, html, there];
