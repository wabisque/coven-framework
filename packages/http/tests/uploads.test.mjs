// Files a form sends (H67): read as they arrive, judged by their bytes, kept in memory or on disk, and gone when the request has been answered.
import { check } from "@coven-js/suite/check";
import { createHash, randomBytes } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { request as rawRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Application } from "@coven-js/foundation";
import { ErrorHandler, UploadedFile, serve } from "@coven-js/http";

const temp = await mkdtemp(join(tmpdir(), "coven-upload-test-"));
const seen = [];

async function start(uploads = {}, maxBodyBytes = 4096) {
  const app = new Application();

  app.instance(ErrorHandler, new ErrorHandler({ log: () => {} }));

  const server = await serve(app, {
    port: 0,
    host: "127.0.0.1",
    maxBodyBytes,
    uploads: { tempPath: temp, ...uploads },
    handler: async request => {
      const files = request.files("file").concat(request.files("files"), request.files("many"));
      const out = [];

      for(const file of files)
        out.push({ name: file.name, size: file.size, type: file.type, clientType: file.clientType, extension: file.extension(), width: file.width, height: file.height, onDisk: file.path() !== null, sha: createHash("sha256").update(await file.bytes()).digest("hex") });

      seen.push(files.map(file => file.path()).filter(Boolean));

      return { files: out, name: request.input("name"), tags: request.input("tags"), keys: Object.keys(request.all()).sort(), has: request.hasFile("file"), none: request.file("nothing") };
    },
  });

  return { port: server.port, close: () => server.close() };
}

const png = UploadedFile.fakeImage("x.png", 120, 80);
const pngBytes = await png.bytes();
const sha = bytes => createHash("sha256").update(bytes).digest("hex");

// Build a multipart body by hand, so chunking and edge cases are ours.
function body(boundary, parts) {
  const chunks = [];

  for(const part of parts) {
    let head = `--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"`;

    if(part.filename !== undefined)
      head += `; filename="${part.filename}"`;

    head += "\r\n";

    if(part.type)
      head += `Content-Type: ${part.type}\r\n`;

    chunks.push(Buffer.from(`${head}\r\n`), Buffer.from(part.data), Buffer.from("\r\n"));
  }

  chunks.push(Buffer.from(`--${boundary}--\r\n`));

  return Buffer.concat(chunks);
}

function send(port, boundary, payload, { split = payload.length, chunked = false, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = rawRequest({ port, host: "127.0.0.1", method: "POST", path: "/", headers: { "content-type": `multipart/form-data; boundary=${boundary}`, ...(chunked ? {} : { "content-length": String(payload.length) }), ...headers } }, res => {
      const parts = [];

      res.on("data", chunk => parts.push(chunk));
      res.on("end", () => {
        const text = Buffer.concat(parts).toString("utf8");

        resolve({ status: res.statusCode, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() });
      });
    });

    req.on("error", reject);

    // Written in pieces of the size given, a tick apart, so the parser sees edges anywhere.
    (async () => {
      for(let at = 0; at < payload.length; at += split) {
        req.write(payload.subarray(at, at + split));
        await new Promise(done => setImmediate(done));
      }

      req.end();
    })().catch(reject);
  });
}

// The folder is removed as the kernel finishes with the request, a moment after the client has its answer.
const left = async () => {
  for(let attempt = 0; attempt < 50; attempt += 1) {
    if((await readdir(temp)).length == 0)
      return 0;

    await new Promise(done => setTimeout(done, 10));
  }

  return (await readdir(temp)).length;
};
const s = await start({ memoryBytes: 1024 });

// A client that goes away mid-upload: nothing runs, nothing is left on disk, and the server stays well.
{
  const before = seen.length;

  for(const abort of ["destroy", "end-early"]) {
    await new Promise(done => {
      const req = rawRequest({ port: s.port, host: "127.0.0.1", method: "POST", path: "/", headers: { "content-type": "multipart/form-data; boundary=ab", "transfer-encoding": "chunked" } });

      req.on("error", () => {});
      req.on("close", done);
      req.write(Buffer.concat([Buffer.from('--ab\r\nContent-Disposition: form-data; name="file"; filename="a.bin"\r\n\r\n'), randomBytes(300_000)]));
      setTimeout(() => abort == "destroy" ? req.destroy() : req.end(), 50);
    });
  }

  check("a client that goes away mid-upload leaves nothing on disk and runs no handler", await left() == 0 && seen.length == before);
  check("…and the server answers the next request", (await send(s.port, "ok", body("ok", [{ name: "name", data: "still here" }]))).json?.name == "still here");
}

// A form: text, a picture, a note — the picture known by its bytes, whatever it's called.
{
  const form = new FormData();

  form.set("name", "Ama");
  form.append("tags", "a");
  form.append("tags", "b");
  form.set("file", new Blob([pngBytes], { type: "text/plain" }), "../../etc/passwd.php");

  const response = await fetch(`http://127.0.0.1:${s.port}/`, { method: "POST", body: form }).then(r => r.json());
  const file = response.files[0];

  check("a file arrives by its field, the form's text with it", response.name == "Ama" && response.tags.join() == "a,b" && response.has && response.none === null && response.keys.join() == "file,name,tags");
  check("a file is judged by its bytes, not by the name or type the client gave", file.type == "image/png" && file.extension == "png" && file.clientType == "text/plain" && file.width == 120 && file.height == 80 && file.sha == sha(pngBytes));
  check("a file's name has no folder in it", file.name == "passwd.php");
}

// What lies about itself.
{
  const php = await send(s.port, "b0", body("b0", [{ name: "file", filename: "me.png", type: "image/png", data: "<?php system($_GET['c']); ?>" }]));
  const exe = await send(s.port, "b1", body("b1", [{ name: "file", filename: "report.pdf", type: "application/pdf", data: Buffer.concat([Buffer.from("MZ"), randomBytes(500)]) }]));
  const pdf = await send(s.port, "b2", body("b2", [{ name: "file", filename: "x", data: "%PDF-1.7\n1 0 obj" }]));

  check("a script named .png is text, not an image", php.json.files[0].type == "text/plain" && php.json.files[0].extension == "txt");
  check("an executable named .pdf is not a pdf", exe.json.files[0].type == "application/octet-stream" && exe.json.files[0].extension == "");
  check("a pdf is known by its start, with no extension given", pdf.json.files[0].type == "application/pdf" && pdf.json.files[0].extension == "pdf");
}

// A large file goes to disk while it arrives, intact, and is gone once the request is answered.
{
  const big = randomBytes(300_000);
  const result = await send(s.port, "bb", body("bb", [{ name: "file", filename: "big.bin", data: big }]), { split: 7919 });
  const file = result.json.files[0];

  check("a file past the memory limit is kept on disk, whole", file.onDisk && file.size == big.length && file.sha == sha(big));
  check("a small file stays in memory", (await send(s.port, "bs", body("bs", [{ name: "file", filename: "s.bin", data: randomBytes(100) }]))).json.files[0].onDisk === false);
  check("a request's temporary files are removed once it's answered", await left() == 0);
}

// The same body, however it's cut: the delimiter is found across chunk edges, and bytes that look like one aren't.
{
  const trap = Buffer.concat([randomBytes(5000), Buffer.from("\r\n--f"), Buffer.from("\r\n--fy\r\n--"), Buffer.from("\r--fz\n--fz\r\n-"), Buffer.from("\r\n"), randomBytes(3000)]);
  const payload = body("fz", [{ name: "name", data: "Kofi" }, { name: "file", filename: "a.bin", data: trap }, { name: "many", filename: "b.bin", data: "" }, { name: "many", filename: "c.bin", data: "c" }]);
  const whole = await send(s.port, "fz", payload);
  let same = whole.status == 200 && whole.json.files.length == 3 && whole.json.files[0].sha == sha(trap) && whole.json.name == "Kofi";

  for(const split of [1, 2, 3, 5, 6, 7, 13, 64, 1000]) {
    const piece = await send(s.port, "fz", payload, { split, chunked: split % 2 == 1 });

    same &&= JSON.stringify(piece.json) == JSON.stringify(whole.json);
  }

  check("a body gives the same input however it's cut into chunks", same);
  check("nothing is left on disk after those either", await left() == 0);
}

// Names: lists, `[]`, nothing chosen, and keys that mean harm.
{
  const result = await send(s.port, "nm", body("nm", [
    { name: "files[]", filename: "one.txt", data: "1" },
    { name: "tags[]", data: "only" },
    { name: "file", filename: "", type: "application/octet-stream", data: "" },
    { name: "__proto__", data: "x" },
    { name: "file", filename: "two.txt", data: "2" },
  ]));

  check("a field ending [] is always a list, even of one", result.json.files.length == 2 && Array.isArray(result.json.tags) && result.json.tags.join() == "only");
  check("a file input with nothing chosen is no file", result.json.keys.join() == "file,files,tags" && result.json.files.filter(file => file.name == "two.txt").length == 1);
  check("a field named __proto__ is dropped", !result.json.keys.includes("__proto__"));
}

// Refused: malformed (400) and too large (413) — and what was written is removed.
{
  const full = body("er", [{ name: "file", filename: "a.bin", data: randomBytes(5000) }]);
  const truncated = await send(s.port, "er", full.subarray(0, full.length - 40));
  const noName = await send(s.port, "er", Buffer.from("--er\r\nContent-Disposition: form-data\r\n\r\nx\r\n--er--\r\n"));
  const junk = await send(s.port, "er", Buffer.from("--er\r\nnot a header\r\n\r\nx\r\n--er--\r\n"));
  const badBoundary = await send(s.port, "x", Buffer.from("x"), { headers: { "content-type": "multipart/form-data" } });

  check("a body that ends before its last boundary is refused", truncated.status == 400);
  check("a part with no name is refused", noName.status == 400 && junk.status == 400);
  check("multipart with no boundary is refused", badBoundary.status == 400);
  check("a refused upload leaves nothing on disk", await left() == 0);
}

{
  const small = await start({ maxBytes: 3000, maxFiles: 2, memoryBytes: 64 }, 100);
  const tooBig = await send(small.port, "lm", body("lm", [{ name: "file", filename: "a.bin", data: randomBytes(4000) }]));
  const tooBigChunked = await send(small.port, "lm", body("lm", [{ name: "file", filename: "a.bin", data: randomBytes(4000) }]), { chunked: true, split: 500 });
  const tooMany = await send(small.port, "lm", body("lm", [1, 2, 3].map(n => ({ name: "files", filename: `${n}.bin`, data: "x" }))));
  const longField = await send(small.port, "lm", body("lm", [{ name: "name", data: "x".repeat(200) }]));
  const fine = await send(small.port, "lm", body("lm", [{ name: "files", filename: "a.bin", data: randomBytes(200) }, { name: "name", data: "ok" }]));

  check("a body over the upload limit is 413, by its length or as it arrives", tooBig.status == 413 && tooBigChunked.status == 413);
  check("more files than allowed is 413", tooMany.status == 413);
  check("text fields are held to maxBodyBytes", longField.status == 413);
  check("a body within the limits is read", fine.status == 200 && fine.json.files.length == 1 && fine.json.name == "ok");
  check("refusals left nothing on disk", await left() == 0);
  await small.close();
}

// A form request's copy sees the files too, and fakes make them in tests.
{
  const fake = UploadedFile.fake("notes.txt", "hello");
  const image = UploadedFile.fakeImage("a.png", 10, 20);

  check("a fake file is judged as a real one", fake.type == "text/plain" && fake.size == 5 && image.type == "image/png" && image.width == 10 && image.height == 20 && image.extension() == "png");
  check("hashName is random, with the extension its bytes say", /^[0-9a-f]{40}\.png$/.test(image.hashName()) && image.hashName() != image.hashName());
  check("store() without storage says what to do", await image.store("x").then(() => "stored", error => error.message.includes("StorageServiceProvider")) === true);
}

await s.close();
await rm(temp, { recursive: true, force: true });

// The file rules judge what the parser found.
{
  const { validate } = await import("@coven-js/validation");
  const photo = UploadedFile.fakeImage("a.png", 120, 80);
  const note = UploadedFile.fake("notes.txt", "hello");
  const rules = { photo: "required|image|max:50|dimensions:min_width=100,max_height=100" };
  const passed = await validate({ photo }, rules);
  const failed = await validate({ photo: note }, rules).then(() => null, error => error.errors ?? error);
  const wrongSize = await validate({ photo: UploadedFile.fakeImage("b.png", 50, 50) }, rules).then(() => null, error => error.errors ?? error);
  const typed = await validate({ doc: UploadedFile.fake("a.pdf", "%PDF-1.4 x") }, { doc: "required|mimes:pdf,docx|max:1" });
  const spoof = await validate({ doc: UploadedFile.fake("a.pdf", "<html></html>") }, { doc: "required|mimes:pdf" }).then(() => null, error => error.errors ?? error);
  const missing = await validate({}, { photo: "required|image" }).then(() => null, error => error.errors ?? error);

  check("a validated file is the file itself, kept whole", passed.photo === photo && passed.photo.width == 120);
  check("image refuses what isn't one, by its bytes", JSON.stringify(failed).includes("image"));
  check("dimensions judge the picture's own size", JSON.stringify(wrongSize).includes("dimensions"));
  check("mimes goes by what the file is, not what it's called", typed.doc.type == "application/pdf" && JSON.stringify(spoof).includes("pdf"));
  check("required refuses a missing file", JSON.stringify(missing).includes("required"));
}
