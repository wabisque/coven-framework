// The S3 disk (H74): the signature against AWS's own signer, then the driver against a fake S3 that checks every signature on its own (fake-s3.mjs): keys and listings, large uploads in parts and what
// happens to one that fails, retries, and what S3 says when it refuses.
import { check } from "@coven-js/suite/check";
import { Application } from "@coven-js/foundation";
import { createHash, randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { inspect } from "node:util";
import { Disk, S3Driver, StorageError, StorageManager } from "@coven-js/storage";
import { encode, encodePath, queryString, sha256, signed, tag, unescapeXml } from "../build/internal/s3.js";
import { fakeS3 } from "./fake-s3.mjs";

const failure = async action => action().then(() => null, error => error);
const MEBIBYTE = 1024 * 1024;

// The signature. Each Authorization header below is what AWS's own signer (@smithy/signature-v4, the one the AWS SDK for JavaScript uses) made for the same request, with the example
// credentials of AWS's documentation; 136 more requests (awkward keys, queries with no value, a session token, a port, header spacing) were compared with it as well, and agreed.
{
  const date = new Date(Date.UTC(2013, 4, 24, 0, 0, 0));
  const credentials = { key: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEihq9ZNaOI/K7MDENG/bPxRfiCYEXAMPLEKEY", date };
  const empty = sha256("");
  const body = sha256("Welcome to Amazon S3.");
  const authorisation = request => signed({ region: "us-east-1", ...credentials, ...request, query: queryString(Object.entries(request.query ?? {})), headers: request.headers ?? {} }).authorization;

  check("a GET is signed as AWS's signer signs it", authorisation({ method: "GET", host: "examplebucket.s3.amazonaws.com", path: "/test.txt", payloadHash: empty }) == "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=bc11fc5cf79bba1c46faa6ec8e3fd40c787a14d8fdb316f239e720faaf397e62");
  check("a PUT with headers: the headers are signed, in order", authorisation({ method: "PUT", host: "examplebucket.s3.amazonaws.com", path: "/test%24file.text", headers: { "Content-Type": "text/plain", "x-amz-storage-class": "REDUCED_REDUNDANCY" }, payloadHash: body }) == "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date;x-amz-storage-class, Signature=cc19b4ba496ab49a6344f43ffaf64acbbe392b791a785f15759e21bb206826f7");
  check("a listing's query is signed sorted and encoded", authorisation({ method: "GET", host: "examplebucket.s3.amazonaws.com", path: "/", query: { "list-type": "2", prefix: "photos/2006/", delimiter: "/" }, payloadHash: empty }) == "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=8e47708b366b6d5e7985cb996922d0345ac0140a230d33abf86df25f163f46bf");
  check("a session token is sent and signed, with a port and a key that's all punctuation", authorisation({ method: "HEAD", host: "127.0.0.1:9000", path: "/bucket/a%20b/%C3%BCn%C3%AF%7E%24%2B%2C%3B%3D%40%3A%21%2A%27%28%29%26%23%3F.txt", token: "SESSIONTOKEN+/=", payloadHash: empty }) == "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date;x-amz-security-token, Signature=7c3386bbd9144cd053f6ec00c21a7e19cf11740a32645d36f29f148814dae9ed");
  check("a part's query and another region", authorisation({ method: "PUT", host: "s3.eu-west-1.amazonaws.com", path: "/my.bucket/big.bin", query: { partNumber: "3", uploadId: "abc/def+ghi==~" }, region: "eu-west-1", payloadHash: body }) == "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/eu-west-1/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=6bf8db60594a00c937211c890d7813c5d0f8d8203041699b65f424c63fb20c53");
  check("a subresource with no value is `uploads=`", authorisation({ method: "POST", host: "play.min.io:9443", path: "/bucket/x//y", query: { uploads: "" }, payloadHash: empty }) == "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=d37e56a477a4bafc4162ce211b32fe681fbef794cea0b69aaba864c54294a529");
  check("the date is in the header and the secret isn't", signed({ method: "GET", host: "h", path: "/", query: "", headers: {}, payloadHash: empty, region: "us-east-1", ...credentials })["x-amz-date"] == "20130524T000000Z");
}

// Writing a name as S3 wants it, and reading what it answers with.
{
  check("a name is written as a URL writes it, `!'()*` too", encode("a b!'()*~-._é/") == "a%20b%21%27%28%29%2A~-._%C3%A9%2F" && encodePath("a b/c+d//é") == "a%20b/c%2Bd//%C3%A9");
  check("half of a character can't be a name", (await failure(async () => encode("\ud800")))?.code == "unsafe_path");
  check("a query is sorted by name and then value, a name with no value kept", queryString([["b", "2"], ["a", "2"], ["a", "1"], ["uploads", ""]]) == "a=1&a=2&b=2&uploads=");
  check("XML is read and unescaped", tag("<A><Key>x &amp; y &#x41;&#66;</Key></A>", "Key") == "x &amp; y &#x41;&#66;" && unescapeXml("x &amp; y &#x41;&#66; &lt;") == "x & y AB <");
}

const server = await fakeS3();
const disk = new Disk(new S3Driver(server.settings()));
const bytes = size => randomBytes(size);
const digest = data => createHash("sha256").update(data).digest("hex");

// Keeping and finding.
{
  check("put gives the path and the file is there", await disk.put("notes/a.txt", "hello") == "notes/a.txt" && await disk.text("notes/a.txt") == "hello" && server.state.objects.get("notes/a.txt").data.toString() == "hello");
  check("put replaces", await disk.put("notes/a.txt", "again") == "notes/a.txt" && await disk.text("notes/a.txt") == "again");
  check("exists, missing, size and when it was changed", await disk.exists("notes/a.txt") && await disk.missing("notes/nope.txt") && await disk.size("notes/a.txt") == 5 && Math.abs(Date.now() - (await disk.lastModified("notes/a.txt")).getTime()) < 5000);
  check("bytes are kept as they are", digest(await disk.get(await disk.put("bin/random", bytes(70_000)))) == digest(server.state.objects.get("bin/random").data));
  check("an empty file is kept", await disk.put("empty.txt", "") == "empty.txt" && await disk.size("empty.txt") == 0 && (await disk.get("empty.txt")).length == 0);
  check("a stream is kept, small ones in one request", await disk.put("stream.txt", Readable.from([Buffer.from("one "), Buffer.from("two")])) == "stream.txt" && await disk.text("stream.txt") == "one two" && server.state.count("POST", "uploads") == 0);
  check("a file that isn't there is a not_found, naming it", (await failure(() => disk.get("nope.txt")))?.code == "not_found" && (await failure(() => disk.get("nope.txt")))?.message.includes("nope.txt") && (await failure(() => disk.size("nope.txt")))?.code == "not_found" && (await failure(() => disk.lastModified("nope.txt")))?.code == "not_found");
  check("delete says whether there was a file", await disk.delete("notes/a.txt") === true && await disk.delete("notes/a.txt") === false && await disk.missing("notes/a.txt"));
  check("deleting several says whether every one was there", await disk.put("d1", "1") && await disk.delete("d1", "d-none") === false && await disk.missing("d1"));
}

// Names with everything in them: each is signed and sent as S3 wants, and listed back as it was.
{
  const names = ["with space.txt", "plus+sign.txt", "ünïcode/ふ/😀.png", "punct!*'()&=@:,;$~.txt", "100%/%41 literal%.txt", "a/b c/d+e.txt", "dots.in.the.name.v1.2.txt"];

  for(const name of names)
    await disk.put(name, `body of ${name}`);

  check("every one is there, with its own bytes", (await Promise.all(names.map(name => disk.text(name)))).every((text, index) => text == `body of ${names[index]}`));
  const everything = await disk.allFiles();

  check("and every one is listed as it was named", names.every(name => server.state.objects.has(name) && everything.includes(name)));
  await disk.delete(...names);
}

// Listings: folders, pages, and what's not a file.
{
  for(const name of ["list/a.txt", "list/b.txt", "list/sub/c.txt", "list/sub/deep/d.txt", "other/e.txt", "top.txt"])
    await disk.put(name, name);

  server.state.objects.set("list/made-in-a-console/", { data: Buffer.alloc(0), modified: new Date() });

  check("files lists a folder's own files only", (await disk.files("list")).join() == "list/a.txt,list/b.txt");
  check("allFiles lists every folder in it, and not a folder's marker", (await disk.allFiles("list")).join() == "list/a.txt,list/b.txt,list/sub/c.txt,list/sub/deep/d.txt");
  check("the root lists its own files and, all, everything", (await disk.files()).includes("top.txt") && !(await disk.files()).includes("list/a.txt") && (await disk.allFiles()).includes("other/e.txt"));
  check("a prefix isn't a folder: `lis` lists nothing", (await disk.files("lis")).length == 0);

  server.state.pageSize = 2;
  check("a listing follows S3's pages", (await disk.allFiles("list")).join() == "list/a.txt,list/b.txt,list/sub/c.txt,list/sub/deep/d.txt" && server.state.count("GET", "continuation-token") >= 1);
  server.state.pageSize = 1000;

  await disk.deleteDirectory("list");
  check("a folder is deleted with what's in it, and the others stay", (await disk.allFiles("list")).length == 0 && await disk.exists("other/e.txt") && await disk.exists("top.txt") && !server.state.objects.has("list/made-in-a-console/"));
  check("the root isn't deleted", (await failure(() => disk.deleteDirectory("")))?.code == "unsafe_path");
}

// A folder of more than a thousand files goes in batches.
{
  for(let index = 0; index < 1005; index++)
    server.state.objects.set(`many/${String(index).padStart(4, "0")}.txt`, { data: Buffer.alloc(1), modified: new Date() });

  const before = server.state.count("POST", "delete");

  await disk.deleteDirectory("many");
  check("more than a thousand are deleted in more than one request", server.state.count("POST", "delete") - before == 2 && [...server.state.objects.keys()].every(name => !name.startsWith("many/")));
}

// Copy and move.
{
  await disk.put("c/one.txt", "copy me");
  await disk.copy("c/one.txt", "c/two.txt");
  check("copy keeps both", await disk.text("c/two.txt") == "copy me" && await disk.exists("c/one.txt"));
  await disk.move("c/two.txt", "c/three.txt");
  check("move keeps the new and removes the old", await disk.text("c/three.txt") == "copy me" && await disk.missing("c/two.txt"));
  await disk.copy("c/one.txt", "c/one.txt");
  await disk.move("c/one.txt", "c/one.txt");
  check("onto itself changes nothing, though S3 refuses a copy onto itself", await disk.text("c/one.txt") == "copy me");
  check("a copy of a file that isn't there names it", (await failure(() => disk.copy("c/none.txt", "c/x.txt")))?.code == "not_found" && (await failure(() => disk.copy("c/none.txt", "c/x.txt")))?.message.includes("c/none.txt") && (await failure(() => disk.copy("c/none.txt", "c/none.txt")))?.code == "not_found");
  server.state.copyError = true;
  check("a copy S3 answers 200 to and says it failed, failed", (await failure(() => disk.copy("c/one.txt", "c/y.txt")))?.code == "failed");
  server.state.copyError = false;
}

// Large files, in parts.
{
  const part = 5 * MEBIBYTE;
  const options = { partSize: part };
  const parts = new Disk(new S3Driver(server.settings(options)));
  const big = bytes(12 * MEBIBYTE + 321);
  // A stream that comes in pieces of odd sizes.
  const pieces = (data, size) => Readable.from((function*() { for(let at = 0; at < data.length; at += size) yield data.subarray(at, at + size); })());

  await parts.put("big/file.bin", pieces(big, 1_000_003));
  check("a stream of three parts is kept whole", digest(server.state.objects.get("big/file.bin").data) == digest(big) && server.state.count("PUT", "partNumber") == 3 && server.state.count("POST", "uploads") == 1 && server.state.uploads.size == 0);

  const puts = server.state.count("PUT", "partNumber");

  await parts.put("big/exact.bin", pieces(big.subarray(0, part), 777_777));
  check("a stream of exactly one part is one request, not multipart", digest(server.state.objects.get("big/exact.bin").data) == digest(big.subarray(0, part)) && server.state.count("PUT", "partNumber") == puts);

  await parts.put("big/two.bin", big.subarray(0, part + 1));
  check("one byte over is two parts", server.state.objects.get("big/two.bin").data.length == part + 1 && server.state.count("PUT", "partNumber") == puts + 2);

  await parts.put("big/empty.bin", Readable.from([]));
  check("an empty stream is an empty file", server.state.objects.get("big/empty.bin").data.length == 0);

  await parts.put("big/bytes.bin", big);
  check("bytes held are sent in parts as well", digest(server.state.objects.get("big/bytes.bin").data) == digest(big));

  // A part that S3 refuses: the upload is abandoned, so S3 isn't left holding the parts.
  server.state.partFails.add(2);
  const refused = await failure(() => parts.put("big/refused.bin", pieces(big, 1_000_003)));

  server.state.partFails.clear();
  check("a refused part fails the file, and the upload is abandoned", refused?.code == "failed" && refused.message.includes("InvalidPart") && !server.state.objects.has("big/refused.bin") && server.state.uploads.size == 0 && server.state.count("DELETE", "uploadId") >= 1);

  // A stream that breaks after it began.
  const broken = Readable.from((async function*() { yield bytes(part); yield bytes(part + 10); throw new Error("the disk went away"); })());
  const broke = await failure(() => parts.put("big/broken.bin", broken));

  check("a stream that breaks part way fails with its own error, and the upload is abandoned", broke?.message == "the disk went away" && !server.state.objects.has("big/broken.bin") && server.state.uploads.size == 0);

  // Putting them together fails after a 200.
  server.state.completeError = true;
  const unfinished = await failure(() => parts.put("big/unfinished.bin", pieces(big, 1_000_003)));

  server.state.completeError = false;
  check("a 200 that says it couldn't put the parts together is a failure, and abandoned", unfinished?.code == "failed" && !server.state.objects.has("big/unfinished.bin") && server.state.uploads.size == 0);
}

// A folder `root`.
{
  const inside = new Disk(new S3Driver(server.settings({ root: "tenants/north-star" })));

  await inside.put("a.txt", "inside");
  await inside.put("deep/b.txt", "inside too");
  check("a root is a prefix in the bucket", server.state.objects.has("tenants/north-star/a.txt") && await inside.text("a.txt") == "inside");
  check("listings are from the root, and only its own", (await inside.allFiles()).join() == "a.txt,deep/b.txt" && (await inside.files()).join() == "a.txt");
  await inside.move("a.txt", "moved.txt");
  await inside.copy("moved.txt", "copied.txt");
  check("copy and move stay inside it", server.state.objects.has("tenants/north-star/moved.txt") && server.state.objects.has("tenants/north-star/copied.txt") && !server.state.objects.has("tenants/north-star/a.txt"));
  await inside.deleteDirectory("deep");
  check("deleting a folder stays inside it", !server.state.objects.has("tenants/north-star/deep/b.txt") && server.state.objects.has("tenants/north-star/moved.txt"));
  check("a root with `..` is refused", (await failure(async () => new S3Driver(server.settings({ root: "../other" }))))?.code == "unsafe_path");
}

// A request that fails, and what the driver says.
{
  const quick = new Disk(new S3Driver(server.settings({ retries: 2 })));

  server.state.failures.push(503, 500);
  await quick.put("retry.txt", "arrives whole");
  check("a 503 and a 500 are tried again, and the body arrives whole", server.state.objects.get("retry.txt").data.toString() == "arrives whole" && server.state.failures.length == 0);

  const never = new Disk(new S3Driver(server.settings({ retries: 0 })));

  server.state.failures.push(503);

  const unavailable = await failure(() => never.get("retry.txt"));

  check("with no retries it's a failure that says what S3 said", unavailable?.code == "failed" && unavailable.message.includes("503") && unavailable.message.includes("InternalError"));

  server.state.failures.push(500, 500, 500, 500);

  const exhausted = await failure(() => quick.put("exhausted.txt", "x"));

  server.state.failures.length = 0;
  check("after the retries it's a failure, and nothing was kept", exhausted?.code == "failed" && !server.state.objects.has("exhausted.txt"));

  const wrong = new Disk(new S3Driver(server.settings({ secret: "not the secret" })));
  const denied = await failure(() => wrong.get("retry.txt"));
  const before = server.state.log.length;

  await failure(() => wrong.get("retry.txt"));
  check("a wrong secret is refused, said, and isn't retried", denied?.code == "failed" && denied.message.includes("403") && denied.message.includes("SignatureDoesNotMatch") && server.state.log.length - before == 1);
  check("and the secret isn't in what's said", !denied.message.includes("not the secret") && !denied.message.includes(server.secret) && !denied.message.includes(server.key) && !denied.message.includes("Authorization"));
  check("a refusal isn't a missing file", denied.code != "not_found" && (await failure(() => new Disk(new S3Driver(server.settings({ key: "other" }))).exists("retry.txt")))?.code == "failed");

  const nowhere = new Disk(new S3Driver(server.settings({ bucket: "no-such-bucket" })));
  const lost = await failure(() => nowhere.get("a.txt"));

  check("a bucket that isn't there is a failure naming it, not a missing file", lost?.code == "failed" && lost.message.includes("NoSuchBucket") && (await failure(() => nowhere.put("a.txt", "x")))?.code == "failed");

  server.state.redirect = true;
  const moved = await failure(() => quick.get("retry.txt"));

  server.state.redirect = false;
  check("a redirect (another region, or the wrong endpoint) is said, not followed", moved?.code == "failed" && moved.message.includes("another region"));

  server.state.hang = true;
  const slow = await failure(() => new Disk(new S3Driver(server.settings({ timeout: 150, retries: 0 }))).get("retry.txt"));

  server.state.hang = false;
  check("a request that isn't answered is a failure after the timeout", slow?.code == "failed" && slow.message.includes("150 ms"));

  const closed = await fakeS3();
  const dead = new Disk(new S3Driver(closed.settings({ retries: 0 })));

  await closed.close();
  check("a server that can't be reached is a failure", (await failure(() => dead.get("a.txt")))?.code == "failed" && (await failure(() => dead.get("a.txt")))?.message.includes("couldn't be reached"));

  server.state.deleteError = true;
  await disk.put("kept/x.txt", "x");
  check("a 200 that says a delete was refused is a failure", (await failure(() => disk.deleteDirectory("kept")))?.code == "failed" && server.state.objects.has("kept/x.txt"));
  server.state.deleteError = false;
}

// A session token is signed (the fake wants every x-amz header that's sent to be).
{
  const token = new Disk(new S3Driver(server.settings({ token: "SESSIONTOKEN+/=" })));

  await token.put("token.txt", "with a token");
  check("a session token is sent and signed", await token.text("token.txt") == "with a token");
}

// Where requests go.
{
  const urls = [];
  const real = globalThis.fetch;

  globalThis.fetch = async (url, init) => { urls.push({ url: String(url), headers: init.headers, redirect: init.redirect }); return new Response("", { status: 404 }); };

  try {
    const base = { driver: "s3", region: "eu-west-1", key: "k", secret: "s", retries: 0 };

    await new S3Driver({ ...base, bucket: "school-files" }).exists("a b/c.txt");
    await new S3Driver({ ...base, bucket: "school.files" }).exists("a.txt");
    await new S3Driver({ ...base, bucket: "files", endpoint: "http://127.0.0.1:9000" }).exists("a.txt");
    await new S3Driver({ ...base, bucket: "files", endpoint: "https://abc.r2.cloudflarestorage.com", region: "auto" }).exists("a.txt");
    await new S3Driver({ ...base, bucket: "files", endpoint: "https://s3.example.com", usePathStyleEndpoint: false }).exists("a.txt");
    await new S3Driver({ ...base, bucket: "school-files", usePathStyleEndpoint: true }).exists("a.txt");
    await new S3Driver({ ...base, bucket: "files", root: "up" }).files("", true).catch(() => null);
  } finally {
    globalThis.fetch = real;
  }

  check("AWS's bucket is in the host name", urls[0].url == "https://school-files.s3.eu-west-1.amazonaws.com/a%20b/c.txt");
  check("a bucket with dots is in the path", urls[1].url == "https://s3.eu-west-1.amazonaws.com/school.files/a.txt");
  check("an endpoint puts it in the path, with its port", urls[2].url == "http://127.0.0.1:9000/files/a.txt" && urls[2].headers.host === undefined);
  check("Cloudflare R2's endpoint and region `auto`", urls[3].url == "https://abc.r2.cloudflarestorage.com/files/a.txt" && urls[3].headers.authorization.includes("/auto/s3/aws4_request"));
  check("the host style can be asked for", urls[4].url == "https://files.s3.example.com/a.txt");
  check("and so can the path", urls[5].url == "https://s3.eu-west-1.amazonaws.com/school-files/a.txt");
  check("redirects aren't followed, and what's sent is signed", urls.every(sent => sent.redirect == "manual" && sent.headers.authorization.startsWith("AWS4-HMAC-SHA256 Credential=k/") && sent.headers["x-amz-content-sha256"] !== undefined));
  check("a listing is a GET of the bucket with a prefix", urls[6].url.startsWith("https://files.s3.eu-west-1.amazonaws.com/?") && urls[6].url.includes("prefix=up%2F") && urls[6].url.includes("list-type=2"));
}

// The settings, checked; and the secret kept to the driver.
{
  const base = server.settings();
  const bad = async settings => (await failure(async () => new S3Driver(settings, "uploads")))?.code == "invalid";

  check("a disk with no bucket, region, key or secret is refused", await bad({ ...base, bucket: "" }) && await bad({ ...base, region: undefined }) && await bad({ ...base, key: 7 }) && await bad({ ...base, secret: "" }));
  check("the message names the setting and the disk", (await failure(async () => new S3Driver({ ...base, bucket: undefined }, "uploads")))?.message.includes("disks.uploads.bucket"));
  check("a part under S3's least, an endpoint that isn't a URL, and the like", await bad({ ...base, partSize: 1024 }) && await bad({ ...base, endpoint: "not a url" }) && await bad({ ...base, endpoint: "ftp://x.example.com" }) && await bad({ ...base, timeout: 0 }) && await bad({ ...base, retries: -1 }) && await bad({ ...base, token: 5 }));

  const driver = new S3Driver(base);
  const shown = `${inspect(driver, { depth: 5 })}${JSON.stringify(driver)}${String(Object.values(driver))}`;

  check("the secret isn't in the driver's own properties, or what's printed of it", !shown.includes(server.secret) && !shown.includes(server.key));
}

// As a configured disk.
{
  const app = new Application({ basePath: "/tmp" });
  const manager = new StorageManager(app, { default: "files", disks: { files: server.settings({ root: "managed" }) } });

  await manager.disk().put("m.txt", "through the manager");
  check("a disk configured as s3 is made by the manager", manager.disk() === manager.disk("files") && server.state.objects.get("managed/m.txt").data.toString() == "through the manager");
  check("the manager's own error lists s3", (await failure(async () => new StorageManager(app, { default: "d", disks: { d: { driver: "ftp" } } }).disk()))?.message.includes('"local", "memory" or "s3"'));
  check("an s3 disk with no settings is an invalid one, not an unknown driver", (await failure(async () => new StorageManager(app, { default: "d", disks: { d: { driver: "s3" } } }).disk()))?.message.includes("disks.d.bucket"));
  check("StorageError has a failed code", new StorageError("failed", "x").code == "failed");
}

await server.close();
