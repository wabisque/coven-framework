// A small S3 for the tests (H74): path-style, in memory, on a port of its own. It answers what S3Driver asks (objects, copies, listings, multipart uploads, batch deletes) as S3 does, including its
// less obvious ways (a 200 that says it failed, a listing's names URL-encoded with `+` for a space, a copy onto itself refused, a part under 5 MiB refused), and it *checks the signature* of
// every request: recomputed here from what arrived (the path decoded and encoded again, the query sorted, the headers the request says it signed, the body's own hash), in code that is not the
// driver's. A request that S3 would refuse is refused here, so a driver that signs wrongly can't pass.
import { createHash, createHmac } from "node:crypto";
import { createServer } from "node:http";

const hex = data => createHash("sha256").update(data).digest("hex");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
const rfc = text => encodeURIComponent(text).replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
const escaped = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unescaped = text => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const listed = key => key.split("/").map(piece => rfc(piece).replace(/%20/g, "+")).join("/");

export async function fakeS3({ bucket = "bucket", key = "AKIDEXAMPLE", secret = "SECRETEXAMPLEKEY+/0123", region = "us-east-1", pageSize = 1000 } = {}) {
  const state = {
    objects: new Map(),
    uploads: new Map(),
    log: [],
    pageSize,
    // Statuses to answer the next requests with, before anything else (a 503 or two).
    failures: [],
    hang: false,
    redirect: false,
    // Answers that are 200 and say they failed.
    copyError: false,
    completeError: false,
    deleteError: false,
    // Part numbers to refuse.
    partFails: new Set(),
    // Requests answered, by "METHOD query-name" ("PUT partNumber").
    count: (method, name = "") => state.log.filter(entry => entry.method == method && (name == "" || entry.query.includes(name))).length
  };
  const sockets = new Set();

  function verify(request, body) {
    const found = /^AWS4-HMAC-SHA256 Credential=([^/]+)\/(\d{8})\/([^/]+)\/s3\/aws4_request, SignedHeaders=([^,]+), Signature=([0-9a-f]{64})$/.exec(request.headers.authorization ?? "");

    if(!found)
      return ["AccessDenied", "Missing or malformed authorization."];

    const [, id, day, signedRegion, list, signature] = found;
    const names = list.split(";");

    if(id != key)
      return ["InvalidAccessKeyId", "No such key."];

    if(signedRegion != region)
      return ["AuthorizationHeaderMalformed", `The region is ${region}.`];

    for(const required of ["host", "x-amz-date", "x-amz-content-sha256"])
      if(!names.includes(required))
        return ["AccessDenied", `${required} must be signed.`];

    // S3 wants every x-amz header that's sent to be signed.
    for(const sent of Object.keys(request.headers))
      if(sent.startsWith("x-amz-") && !names.includes(sent))
        return ["AccessDenied", `${sent} was sent and not signed.`];

    if(request.headers["x-amz-content-sha256"] != hex(body))
      return ["XAmzContentSHA256Mismatch", "The body isn't what x-amz-content-sha256 says."];

    const stamp = request.headers["x-amz-date"];

    if(!/^\d{8}T\d{6}Z$/.test(stamp) || stamp.slice(0, 8) != day || Math.abs(Date.parse(`${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T${stamp.slice(9, 11)}:${stamp.slice(11, 13)}:${stamp.slice(13, 15)}Z`) - Date.now()) > 15 * 60_000)
      return ["RequestTimeTooSkewed", "The date is too far from now."];

    const [rawPath, rawQuery = ""] = request.url.split("?");
    const path = rawPath.split("/").map(piece => rfc(decodeURIComponent(piece))).join("/");
    const query = rawQuery === "" ? "" : rawQuery.split("&").map(pair => { const [name, ...value] = pair.split("="); return [rfc(decodeURIComponent(name)), rfc(decodeURIComponent(value.join("=")))]; })
      .sort((left, right) => left[0] == right[0] ? (left[1] < right[1] ? -1 : 1) : (left[0] < right[0] ? -1 : 1)).map(pair => pair.join("=")).join("&");
    const headers = names.map(name => `${name}:${String(request.headers[name]).trim().replace(/\s+/g, " ")}\n`).join("");
    const canonical = `${request.method}\n${path}\n${query}\n${headers}\n${list}\n${request.headers["x-amz-content-sha256"]}`;
    const toSign = `AWS4-HMAC-SHA256\n${stamp}\n${day}/${region}/s3/aws4_request\n${hex(canonical)}`;
    const expected = createHmac("sha256", hmac(hmac(hmac(hmac(`AWS4${secret}`, day), region), "s3"), "aws4_request")).update(toSign).digest("hex");

    return expected == signature ? null : ["SignatureDoesNotMatch", "The request signature we calculated does not match the signature you provided."];
  }

  const server = createServer((request, response) => {
    const chunks = [];

    request.on("data", chunk => chunks.push(chunk));
    request.on("end", () => {
      const body = Buffer.concat(chunks);
      const url = new URL(request.url, "http://s3.test");
      const query = [...url.searchParams.keys()].join("&");
      const entry = { method: request.method, path: url.pathname, query, status: 0 };

      state.log.push(entry);

      const send = (status, text = "", headers = {}) => {
        entry.status = status;

        if(request.method == "HEAD") {
          response.writeHead(status, headers);
          response.end();
        } else {
          response.writeHead(status, { "content-type": "application/xml", ...headers });
          response.end(text);
        }
      };
      const fail = (status, code, message) => send(status, `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code><Message>${message}</Message></Error>`);

      if(state.hang)
        return;

      if(state.redirect)
        return send(301, "<Error><Code>PermanentRedirect</Code></Error>", { location: "https://elsewhere.example/" });

      if(state.failures.length)
        return fail(state.failures.shift(), "InternalError", "We encountered an internal error. Please try again.");

      const refused = verify(request, body);

      if(refused)
        return fail(refused[0] == "SignatureDoesNotMatch" || refused[0] == "InvalidAccessKeyId" || refused[0] == "AccessDenied" ? 403 : 400, refused[0], refused[1]);

      const pieces = decodeURIComponent(url.pathname).split("/").slice(1);

      if(pieces[0] != bucket)
        return fail(404, "NoSuchBucket", "The specified bucket does not exist");

      const name = pieces.slice(1).join("/");
      const parameter = url.searchParams;
      const etag = data => `"${createHash("md5").update(data).digest("hex")}"`;

      if(request.method == "GET" && name == "" && parameter.get("list-type") == "2") {
        const prefix = parameter.get("prefix") ?? "";
        const delimiter = parameter.get("delimiter");
        const after = parameter.get("continuation-token") ? Buffer.from(parameter.get("continuation-token"), "base64").toString("utf8") : "";
        const keys = [...state.objects.keys()].filter(each => each.startsWith(prefix) && each > after).sort();
        const contents = [];
        const prefixes = new Set();
        let truncated = false;

        for(const each of keys) {
          const rest = each.slice(prefix.length);

          if(delimiter && rest.includes(delimiter)) {
            prefixes.add(prefix + rest.slice(0, rest.indexOf(delimiter) + 1));

            continue;
          }

          if(contents.length == state.pageSize) {
            truncated = true;

            break;
          }

          contents.push(each);
        }

        const show = each => parameter.get("encoding-type") == "url" ? listed(each) : escaped(each);

        return send(200, `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>${bucket}</Name><Prefix>${show(prefix)}</Prefix><KeyCount>${contents.length}</KeyCount><IsTruncated>${truncated}</IsTruncated>${truncated ? `<NextContinuationToken>${Buffer.from(contents.at(-1)).toString("base64")}</NextContinuationToken>` : ""}${contents.map(each => `<Contents><Key>${show(each)}</Key><Size>${state.objects.get(each).data.length}</Size></Contents>`).join("")}${[...prefixes].map(each => `<CommonPrefixes><Prefix>${show(each)}</Prefix></CommonPrefixes>`).join("")}</ListBucketResult>`);
      }

      if(request.method == "POST" && name == "" && parameter.has("delete")) {
        if(request.headers["content-md5"] != createHash("md5").update(body).digest("base64"))
          return fail(400, "InvalidDigest", "The Content-MD5 you specified was invalid.");

        const asked = [...body.toString("utf8").matchAll(/<Key>([\s\S]*?)<\/Key>/g)].map(match => unescaped(match[1]));

        if(state.deleteError)
          return send(200, `<?xml version="1.0" encoding="UTF-8"?><DeleteResult><Error><Key>${escaped(asked[0])}</Key><Code>AccessDenied</Code><Message>Access Denied</Message></Error></DeleteResult>`);

        for(const each of asked)
          state.objects.delete(each);

        return send(200, `<?xml version="1.0" encoding="UTF-8"?><DeleteResult/>`);
      }

      if(name == "")
        return fail(400, "InvalidRequest", "No such thing at the bucket.");

      if(request.method == "POST" && parameter.has("uploads")) {
        const id = `upload-${state.uploads.size + 1}-${Date.now()}/with+odd=chars`;

        state.uploads.set(id, { name, parts: new Map() });

        return send(200, `<?xml version="1.0" encoding="UTF-8"?><InitiateMultipartUploadResult><Bucket>${bucket}</Bucket><Key>${escaped(name)}</Key><UploadId>${escaped(id)}</UploadId></InitiateMultipartUploadResult>`);
      }

      if(parameter.has("uploadId")) {
        const upload = state.uploads.get(parameter.get("uploadId"));

        if(!upload)
          return fail(404, "NoSuchUpload", "The specified upload does not exist.");

        if(request.method == "PUT") {
          const number = Number(parameter.get("partNumber"));

          if(state.partFails.has(number))
            return fail(400, "InvalidPart", `Part ${number} is refused.`);

          upload.parts.set(number, body);

          return send(200, "", { etag: etag(body) });
        }

        if(request.method == "DELETE") {
          state.uploads.delete(parameter.get("uploadId"));

          return send(204);
        }

        if(request.method == "POST") {
          const asked = [...body.toString("utf8").matchAll(/<Part><PartNumber>(\d+)<\/PartNumber><ETag>([\s\S]*?)<\/ETag><\/Part>/g)].map(match => [Number(match[1]), unescaped(match[2])]);

          if(state.completeError)
            return send(200, `<?xml version="1.0" encoding="UTF-8"?><Error><Code>InternalError</Code><Message>We encountered an internal error.</Message></Error>`);

          for(const [index, [number, tagged]] of asked.entries()) {
            const part = upload.parts.get(number);

            if(!part || etag(part) != tagged || (index > 0 && number <= asked[index - 1][0]))
              return fail(400, "InvalidPart", "One or more of the specified parts could not be found, or the order is wrong.");

            if(index < asked.length - 1 && part.length < 5 * 1024 * 1024)
              return fail(400, "EntityTooSmall", "Your proposed upload is smaller than the minimum allowed size.");
          }

          const data = Buffer.concat(asked.map(([number]) => upload.parts.get(number)));

          state.objects.set(upload.name, { data, modified: new Date() });
          state.uploads.delete(parameter.get("uploadId"));

          return send(200, `<?xml version="1.0" encoding="UTF-8"?><CompleteMultipartUploadResult><Key>${escaped(upload.name)}</Key><ETag>${escaped(etag(data))}</ETag></CompleteMultipartUploadResult>`);
        }
      }

      if(request.method == "PUT" && request.headers["x-amz-copy-source"]) {
        const source = decodeURIComponent(request.headers["x-amz-copy-source"]).replace(/^\//, "");

        if(!source.startsWith(`${bucket}/`))
          return fail(404, "NoSuchBucket", "The specified bucket does not exist");

        const from = source.slice(bucket.length + 1);

        if(state.copyError)
          return send(200, `<?xml version="1.0" encoding="UTF-8"?><Error><Code>InternalError</Code><Message>We encountered an internal error.</Message></Error>`);

        if(!state.objects.has(from))
          return fail(404, "NoSuchKey", "The specified key does not exist.");

        if(from == name)
          return fail(400, "InvalidRequest", "This copy request is illegal because it is trying to copy an object to itself without changing the object's metadata, storage class, website redirect location or encryption attributes.");

        state.objects.set(name, { data: Buffer.from(state.objects.get(from).data), modified: new Date() });

        return send(200, `<?xml version="1.0" encoding="UTF-8"?><CopyObjectResult><ETag>${escaped(etag(state.objects.get(name).data))}</ETag></CopyObjectResult>`);
      }

      if(request.method == "PUT") {
        state.objects.set(name, { data: body, modified: new Date() });

        return send(200, "", { etag: etag(body) });
      }

      if(request.method == "GET" || request.method == "HEAD") {
        const found = state.objects.get(name);

        if(!found)
          return request.method == "HEAD" ? send(404) : fail(404, "NoSuchKey", "The specified key does not exist.");

        const headers = { etag: etag(found.data), "last-modified": found.modified.toUTCString(), "content-length": String(found.data.length) };

        if(request.method == "HEAD")
          return send(200, "", headers);

        entry.status = 200;
        response.writeHead(200, { "content-type": "application/octet-stream", ...headers });

        return response.end(found.data);
      }

      if(request.method == "DELETE") {
        state.objects.delete(name);

        return send(204);
      }

      return fail(400, "InvalidRequest", "Not something this S3 does.");
    });
  });

  server.on("connection", socket => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));

  // A test that throws before it closes the server mustn't be kept from ending by it.
  server.unref();

  const { port } = server.address();

  return {
    state,
    bucket,
    key,
    secret,
    region,
    port,
    url: `http://127.0.0.1:${port}`,
    // The disk's settings for it.
    settings: (extra = {}) => ({ driver: "s3", bucket, region, key, secret, endpoint: `http://127.0.0.1:${port}`, retryDelay: 1, ...extra }),
    close: () => new Promise(resolve => {
      for(const socket of sockets)
        socket.destroy();

      server.close(resolve);
    })
  };
}
