// The Response facade and the response() helper (H50): `response()` is a factory that makes JSON, downloads, files, redirects and 204s as Response's statics do; with a body it's a response of it; the
// statics take headers; `Response.file()` reads a file from disk.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { check } from "@coven-js/suite/check";

const { Response, ResponseFactory, response } = await import("@coven-js/http");

const header = (made, name) => String(made.header(name));

check("response(): no arguments, the factory — always the same one", response() instanceof ResponseFactory && response() === response());
const plain = response("Created", 201, { "x-id": "4" });
check("response(body, status, headers): a response of them", plain instanceof Response && plain.status() == 201 && header(plain, "x-id") == "4" && header(plain, "content-type") == "text/html; charset=utf-8");
check("…null or bytes are bodies too", response(null, 202).status() == 202 && header(response(new Uint8Array([1])), "content-type") == "application/octet-stream");

const json = response().json({ ok: true }, 201, { "x-trace": "abc" });
check("response().json(): JSON, a status, headers of its own beside its type", json.status() == 201 && header(json, "content-type") == "application/json; charset=utf-8" && header(json, "x-trace") == "abc");
check("…Response.json() takes them too, and one that's a content-type of its own wins", header(Response.json({}, 200, { "content-type": "application/vnd.api+json" }), "content-type").startsWith("application/vnd.api+json"));

const download = response().download("a,b\n", "report.csv");
check("response().download(): as Response.download() — an attachment, its type by extension", header(download, "content-disposition").startsWith('attachment; filename="report.csv"') && header(download, "content-type").startsWith("text/csv"));
check("response().redirect(): a 302 to where, or another status; headers kept", response().redirect("/login").status() == 302 && header(response().redirect("/login"), "location") == "/login" && response().redirect("/x", 301, { "x-a": "1" }).status() == 301 && header(response().redirect("/x", 301, { "x-a": "1" }), "x-a") == "1");
check("response().noContent(): 204 with no body", response().noContent().status() == 204);
check("response().make() is response(body)", response().make("hi", 200, { "x-a": "1" }).status() == 200 && header(response().make("hi"), "content-type") == "text/html; charset=utf-8");

const folder = await mkdtemp(join(tmpdir(), "coven-response-"));

try {
  await writeFile(join(folder, "photo.png"), Buffer.from([137, 80, 78, 71]));
  const shown = await response().file(join(folder, "photo.png"));
  check("response().file(): a file of the disk, shown in the browser (inline), named and typed by its own name", header(shown, "content-disposition").startsWith('inline; filename="photo.png"') && header(shown, "content-type") == "image/png");
  const saved = await Response.file(join(folder, "photo.png"), { name: "Photo of Ama.png", inline: false });
  check("…`name` and `inline: false` make it a download under another name", header(saved, "content-disposition").startsWith('attachment; filename="Photo of Ama.png"'));
  check("…a file that isn't there is the error readFile gives", await response().file(join(folder, "none.png")).then(() => null, error => error.code) == "ENOENT");
} finally {
  await rm(folder, { recursive: true });
}
