import { Response } from "@coven-js/http";
import View from "#view/View";

// A page from a view (H51), as Laravel's `view()`: the HTML of `resources/views/invoices/show.mana`, given the data as its props, as a response a controller can return —
// `return view("invoices.show", { invoice })`.
export async function view(name: string, data: Readonly<Record<string, unknown>> = {}, status = 200): Promise<Response> {
  return Response.make(await View.render(name, data), status);
}
