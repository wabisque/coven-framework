// Views (H51): Mana templates rendered on the server — a `.mana` file's script, template and parts, the data as props, the facade, the helper and its response — with no browser in the process.
import { fileURLToPath } from "node:url";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { View, ViewManager, ViewServiceProvider, view } = await import("@coven-js/view");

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
