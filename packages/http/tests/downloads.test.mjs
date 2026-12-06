// Response.download() (H41): a file for the browser to save — its type from the name's extension, a Content-Disposition with the name in ASCII and in UTF-8 and
// nothing that could end the header or name a path, `inline` to show it, and not kept by shared caches.
import { createServer } from "node:http";

import { check } from "@coven-js/suite/check";

const { Response } = await import("@coven-js/http");

const header = (response, name) => String(response.header(name));

const sheet = Response.download(Buffer.from("PK"), "invoices.xlsx");
check("download: type by extension, an attachment named so, private, not sniffed", header(sheet, "content-type") == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" && header(sheet, "content-disposition") == `attachment; filename="invoices.xlsx"; filename*=UTF-8''invoices.xlsx` && header(sheet, "cache-control") == "private, no-cache" && header(sheet, "x-content-type-options") == "nosniff");
check("…csv, pdf and text get theirs (text with its charset); one it doesn't know is bytes", header(Response.download("a,b", "x.csv"), "content-type") == "text/csv; charset=utf-8" && header(Response.download(Buffer.from("%PDF"), "X.PDF"), "content-type") == "application/pdf" && header(Response.download("t", "x.txt"), "content-type") == "text/plain; charset=utf-8" && header(Response.download(Buffer.from("x"), "x.unknown"), "content-type") == "application/octet-stream" && header(Response.download(Buffer.from("x"), "noextension"), "content-type") == "application/octet-stream");
check("…`type` overrides it, `inline` shows it in the browser", header(Response.download("x", "x.csv", { type: "text/plain" }), "content-type") == "text/plain; charset=utf-8" && header(Response.download(Buffer.from("%PDF"), "x.pdf", { inline: true }), "content-disposition").startsWith("inline; "));
check("a name with letters ASCII lacks: an ASCII one beside the UTF-8 one — accents dropped, the rest an underscore", header(Response.download("x", "Résumé ɛɔ.csv"), "content-disposition") == `attachment; filename="Resume __.csv"; filename*=UTF-8''R%C3%A9sum%C3%A9%20%C9%9B%C9%94.csv`, header(Response.download("x", "Résumé ɛɔ.csv"), "content-disposition"));
check("quotes, slashes, semicolons, line breaks and controls are taken out of a name; none left is 'download'", header(Response.download("x", 'a"b/c\\d;e\r\nSet-Cookie: x.csv'), "content-disposition") == `attachment; filename="abcdeSet-Cookie: x.csv"; filename*=UTF-8''abcdeSet-Cookie%3A%20x.csv` && header(Response.download("x", '"/\;'), "content-disposition").startsWith('attachment; filename="download"'));
check("the characters RFC 5987 leaves out of the UTF-8 name are escaped: ' ( ) *", header(Response.download("x", "a'b(c)d*e.csv"), "content-disposition").endsWith("filename*=UTF-8''a%27b%28c%29d%2Ae.csv"));

const server = createServer((request, outgoing) => Response.download(Buffer.from("héllo,wörld\n"), "report ɛ.csv").send(outgoing, request.method));

await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const answer = await fetch(`http://127.0.0.1:${server.address().port}/`);
check("served: the bytes, their length, and the headers as a browser reads them", (await answer.text()) == "héllo,wörld\n" && answer.headers.get("content-length") == "14" && answer.headers.get("content-type") == "text/csv; charset=utf-8" && answer.headers.get("content-disposition") == `attachment; filename="report _.csv"; filename*=UTF-8''report%20%C9%9B.csv`, answer.headers.get("content-disposition"));
server.close();
