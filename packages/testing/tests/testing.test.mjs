// HTTP tests (H8): a client for an app served on a free port, Laravel's request helpers, and the response's
// assertions — each passing on what it should, and failing, with node:assert's error, on what it shouldn't.
import { AssertionError } from "node:assert";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Response, UploadedFile } = await import("@coven-js/http");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { createTestClient } = await import("@coven-js/testing");

const app = new Application({ providers: [RoutingServiceProvider], config: { app: { name: "Test" } } });

Route.get("/invoices", request => ({ data: [{ id: 1, number: "INV-1", lines: [{ amount: 5 }] }, { id: 2, number: "INV-2", lines: [] }], page: request.integer("page", 1), header: request.header("x-team") ?? null }));
Route.post("/invoices", async request => Response.json(await request.validate({ number: "required|string", total: "required|numeric|min:0" }), 201));
Route.post("/form", request => ({ seen: request.all(), type: request.header("content-type") }));
Route.post("/upload", async request => ({ photo: request.file("photo")?.toJSON() ?? null, docs: request.files("docs").map(file => file.name), title: request.input("title"), valid: Object.keys(await request.validate({ photo: "required|image|dimensions:width=64" })) }));
Route.delete("/invoices/{invoice}", () => null);
Route.get("/old", () => Response.redirect("/new", 301));
Route.get("/page", () => "<h1>Invoices</h1>");
Route.get("/file", () => Response.download(Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0xff, 0xfe, 0x80, 0xc3, 0x28]), "a.pdf"));
Route.get("/cookies/set", request => Response.json({ sent: request.cookies(), xsrf: request.header("x-xsrf-token") ?? null }).cookie("theme", "dark mode", { minutes: 5 }).cookie("XSRF-TOKEN", "abc", { httpOnly: false }));
Route.get("/cookies/clear", request => Response.json({ sent: request.cookies() }).withoutCookie("theme"));
Route.get("/boom", () => {
  throw new Error("boom");
});

const silence = console.error;
console.error = () => {};
const client = await createTestClient(app);

const throws = run => {
  try {
    run();
    return false;
  } catch(error) {
    return error instanceof AssertionError && error.message.includes("The response:");
  }
};

const list = await client.getJson("/invoices?page=2");
check("getJson(): asks for JSON; the response's status, headers and JSON", list.status == 200 && list.headers.get("content-type")?.startsWith("application/json") && list.json("page") === 2);
check("assertions give the response back, to chain", list.assertOk().assertSuccessful().assertHeader("content-type", "application/json; charset=utf-8").assertHeaderMissing("x-nothing") === list);
check("assertJson(): what's expected among what's there", !throws(() => list.assertJson({ page: 2, data: [{ id: 1 }, { number: "INV-2" }] })) && throws(() => list.assertJson({ page: 3 })) && throws(() => list.assertJson({ data: [{ id: 1 }] })));
check("assertExactJson(): all of it", throws(() => list.assertExactJson({ page: 2 })) && !throws(() => list.assertExactJson(list.json())));
check("assertJsonPath(): a value, or a check, at a dot path", !throws(() => list.assertJsonPath("data.0.number", "INV-1").assertJsonPath("data.1.lines", []).assertJsonPath("page", page => page > 1)) && throws(() => list.assertJsonPath("data.0.number", "INV-2")) && throws(() => list.assertJsonPath("data.5.id", 1)));
check("assertJsonMissingPath(), assertJsonCount()", !throws(() => list.assertJsonMissingPath("data.0.total").assertJsonCount(2, "data").assertJsonCount(1, "data.0.lines")) && throws(() => list.assertJsonCount(3, "data")));
check("assertJsonStructure(): keys, nested ones, and `*` for every item", !throws(() => list.assertJsonStructure({ data: { "*": ["id", "number", { lines: { "*": ["amount"] } }] } })) && throws(() => list.assertJsonStructure({ data: { "*": ["total"] } })));
check("withHeaders(): sent with every request after", (await client.withHeaders({ "x-team": "books" }).getJson("/invoices")).json("header") == "books");

const invalid = await client.postJson("/invoices", { total: -1 });
check("postJson(), and a 422's validation errors: by field, or with a message they contain", !throws(() => invalid.assertUnprocessable().assertJsonValidationErrors(["number", "total"]).assertJsonValidationErrors({ total: "at least 0" })) && throws(() => invalid.assertJsonValidationErrors(["name"])) && throws(() => invalid.assertJsonValidationErrors({ number: "an integer" })));
const created = await client.postJson("/invoices", { number: "INV-3", total: "12.50" });
check("…none, or none for a field", !throws(() => created.assertCreated().assertJsonMissingValidationErrors().assertJsonPath("total", 12.5)) && !throws(() => invalid.assertJsonMissingValidationErrors(["name"])) && throws(() => invalid.assertJsonMissingValidationErrors()));

const form = await client.post("/form", { name: "Ama", tag: "x" });
check("post(): a form's body", form.json("seen.name") == "Ama" && String(form.json("type")).startsWith("application/x-www-form-urlencoded"));
const [deleted, missing, notAllowed, failed, redirected, page] = await Promise.all([client.deleteJson("/invoices/7"), client.getJson("/nowhere"), client.patchJson("/invoices"), client.getJson("/boom"), client.get("/old"), client.get("/page")]);
check("assertNoContent(), assertNotFound(), assertMethodNotAllowed(), assertServerError(): each status's assertion", !throws(() => {
  deleted.assertNoContent();
  missing.assertNotFound();
  notAllowed.assertMethodNotAllowed();
  failed.assertServerError();
}) && throws(() => deleted.assertOk()) && throws(() => missing.assertStatus(200)));
check("assertRedirect(), not followed", !throws(() => redirected.assertRedirect("/new").assertStatus(301)) && throws(() => redirected.assertRedirect("/elsewhere")));
check("assertSee() and assertDontSee()", !throws(() => page.assertSee("Invoices").assertDontSee("Bills")) && throws(() => page.assertSee("Bills")));
check("a failed assertion says what was expected, and shows the response", (() => {
  try {
    missing.assertOk();
  } catch(error) {
    return error.message.startsWith("Expected status 200, got 404.\n\nThe response: 404\n{\"message\":\"Not Found\"}");
  }

  return false;
})());

const set = await client.getJson("/cookies/set");
check("cookies: cookie(), assertCookie(), assertCookieMissing(), each failing as it should", set.cookie("theme") == "dark mode" && !throws(() => set.assertCookie("theme").assertCookie("theme", "dark mode").assertCookieMissing("session")) && throws(() => set.assertCookie("theme", "light")) && throws(() => set.assertCookieMissing("theme")) && throws(() => set.assertCookieExpired("theme")));
const kept = await client.getJson("/cookies/set");
check("…kept by the client and sent back, the XSRF-TOKEN cookie as X-XSRF-TOKEN", kept.json("sent.theme") == "dark mode" && kept.json("xsrf") == "abc" && client.cookies().theme == "dark mode", kept.body);
const cleared = await client.getJson("/cookies/clear");
const after = await client.withCookie("lang", "tw").getJson("/cookies/clear");
check("…one removed is forgotten (assertCookieExpired()); withCookie() adds one; withoutCookies() forgets all", !throws(() => cleared.assertCookieExpired("theme")) && after.json("sent.theme") === undefined && after.json("sent.lang") == "tw" && Object.keys(client.withoutCookies().cookies()).length == 0, after.body);

const file = await client.getJson("/file");
check("bytes(): a download that isn't text comes back whole — every byte, as it was; body is only its text", file.bytes().equals(Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0xff, 0xfe, 0x80, 0xc3, 0x28])) && file.headers.get("content-type") == "application/pdf" && (await client.getJson("/page")).bytes().toString() == "<h1>Invoices</h1>");
const upload = await client.postMultipart("/upload", { title: "Mine", photo: UploadedFile.fakeImage("me.png", 64, 64), docs: [UploadedFile.fake("a.txt", "a"), UploadedFile.fake("b.txt", "b")] }, { headers: { accept: "application/json" } });
const wrong = await client.postMultipart("/upload", { photo: UploadedFile.fakeImage("me.png", 10, 10) }, { headers: { accept: "application/json" } });
check("postMultipart(): fake files go as a browser sends them, and are judged by their bytes", upload.status == 200 && upload.json("photo.type") == "image/png" && upload.json("docs").join() == "a.txt,b.txt" && upload.json("title") == "Mine" && upload.json("valid").join() == "photo" && wrong.status == 422);
await client.close();
console.error = silence;
check("close(): the app's no longer served", await client.getJson("/invoices").then(() => false, () => true));
