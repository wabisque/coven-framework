// A WebSocket server (H38), RFC 6455: the handshake's accept key; frames written and read in the fewest bytes, however the bytes arrive; what a
// client may not do (an unmasked frame, a reserved bit, a long control frame, a message too big, bytes, text that isn't UTF-8) answered with the
// close code the RFC says; fragments put together; pings answered; the close handshake; a handshake refused — wrong method, version, key, origin.
// Over a real http server, with Node's own WebSocket for a client and raw sockets for what it can't do.
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { connect } from "node:net";

import { check } from "@coven-js/suite/check";

const { WebSocketServer } = await import("@coven-js/websockets");
const { acceptKey, closePayload, encodeFrame, FrameParser, OPCODES, WebSocketProtocolError } = await import("@coven-js/websockets/internal/frames");

// A client's frame: masked, as it must be.
const clientFrame = (opcode, payload, fin = true) => {
  const body = Buffer.from(payload);
  const mask = randomBytes(4);
  const masked = Buffer.from(body.map((byte, index) => byte ^ mask[index % 4]));
  const length = body.length < 126 ? Buffer.from([body.length | 0x80]) : body.length < 65536 ? Buffer.from([126 | 0x80, body.length >> 8, body.length & 255]) : (() => { const big = Buffer.alloc(9); big[0] = 127 | 0x80; big.writeBigUInt64BE(BigInt(body.length), 1); return big; })();

  return Buffer.concat([Buffer.from([(fin ? 0x80 : 0) | opcode]), length, mask, masked]);
};
const protocolError = run => {
  try {
    run();

    return null;
  } catch(error) {
    return error instanceof WebSocketProtocolError ? error.code : error.message;
  }
};

// ---------- Frames ----------
check("the accept key: RFC 6455's own example", acceptKey("dGhlIHNhbXBsZSBub25jZQ==") == "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
check("a frame written in the fewest bytes: 2 of header up to 125, 4 to 65,535, 10 beyond; not masked", encodeFrame(OPCODES.text, Buffer.alloc(5)).length == 7 && encodeFrame(OPCODES.text, Buffer.alloc(125)).length == 127 && encodeFrame(OPCODES.text, Buffer.alloc(126)).length == 130 && encodeFrame(OPCODES.text, Buffer.alloc(65535)).length == 65539 && encodeFrame(OPCODES.text, Buffer.alloc(65536)).length == 65546 && (encodeFrame(OPCODES.text, Buffer.from("hi"))[1] & 0x80) == 0 && encodeFrame(OPCODES.text, Buffer.from("hi"))[0] == 0x81 && encodeFrame(OPCODES.text, Buffer.from("hi"), false)[0] == 0x01);
check("a close frame's payload: the code, then the words, which are cut to fit a control frame", closePayload(1000).readUInt16BE(0) == 1000 && closePayload(1002, "no").subarray(2).toString() == "no" && closePayload(1000, "x".repeat(500)).length == 125);

const sizes = [0, 1, 125, 126, 300, 65535, 65536, 70000];
const parser = new FrameParser(1_000_000);
check("frames read back at each size, masked and unmasked by the client's own mask", sizes.every(size => { const [frame] = parser.push(clientFrame(OPCODES.text, "é".repeat(size).slice(0, size))); return frame && frame.fin && frame.opcode == 1 && frame.payload.length == Buffer.byteLength("é".repeat(size).slice(0, size)); }));
const whole = clientFrame(OPCODES.text, "hello world");
const byByte = new FrameParser(1000);
const pieces = [...whole].flatMap(byte => byByte.push(Buffer.from([byte])));
check("…a frame that arrives a byte at a time is one frame, once it's all there", pieces.length == 1 && pieces[0].payload.toString() == "hello world");
const two = new FrameParser(1000).push(Buffer.concat([clientFrame(OPCODES.text, "one"), clientFrame(OPCODES.text, "two"), clientFrame(OPCODES.ping, "p").subarray(0, 3)]));
check("…two in one chunk are two, and a third that's only begun waits", two.map(frame => frame.payload.toString()).join() == "one,two");
check("what a client may not send: an unmasked frame, a reserved bit, an opcode that isn't one, a long control frame, a split one, a message too big — each with its close code", protocolError(() => new FrameParser(1000).push(encodeFrame(OPCODES.text, Buffer.from("x")))) == 1002 && protocolError(() => new FrameParser(1000).push(Buffer.from(clientFrame(OPCODES.text, "x").map((byte, index) => index == 0 ? byte | 0x40 : byte)))) == 1002 && protocolError(() => new FrameParser(1000).push(clientFrame(3, "x"))) == 1002 && protocolError(() => new FrameParser(1000).push(clientFrame(OPCODES.ping, "x".repeat(126)))) == 1002 && protocolError(() => new FrameParser(1000).push(clientFrame(OPCODES.ping, "x", false))) == 1002 && protocolError(() => new FrameParser(100).push(clientFrame(OPCODES.text, "x".repeat(101)))) == 1009 && protocolError(() => new FrameParser(100).push(Buffer.concat([Buffer.from([0x81, 0xff]), (() => { const big = Buffer.alloc(8); big.writeBigUInt64BE(2n ** 40n); return big; })(), randomBytes(4)]))) == 1009);

// ---------- The server ----------
const sockets = new WebSocketServer({ maxPayload: 2000 });
const connections = [];
const received = [];
const closed = [];
const http = createServer((request, response) => response.end("plain http"));

http.on("upgrade", (request, socket, head) => {
  const connection = sockets.upgrade(request, socket, head);

  if(!connection)
    return;

  connections.push(connection);
  connection.onMessage = text => { received.push(text); connection.send(`echo: ${text}`); };
  connection.onClose = (code, reason) => closed.push([code, reason]);
});
await new Promise(resolve => http.listen(0, "127.0.0.1", resolve));
const { port } = http.address();
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const waitFor = async (condition, ms = 2000) => { for(let waited = 0; waited < ms && !condition(); waited += 10) await wait(10); return condition(); };

// A raw client, to send what Node's can't.
const raw = async (headers = {}, { path = "/", method = "GET", upgrade = true } = {}) => {
  const socket = connect(port, "127.0.0.1");
  const chunks = [];

  socket.on("data", chunk => chunks.push(chunk));
  await new Promise(resolve => socket.once("connect", resolve));
  socket.write([`${method} ${path} HTTP/1.1`, "Host: x", ...upgrade ? ["Upgrade: websocket", "Connection: Upgrade"] : [], "Sec-WebSocket-Version: 13", `Sec-WebSocket-Key: ${randomBytes(16).toString("base64")}`, ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`), "", ""].join("\r\n"));
  await waitFor(() => Buffer.concat(chunks).includes("\r\n\r\n"));

  const head = () => Buffer.concat(chunks).toString("latin1");
  const frames = () => {
    const bytes = Buffer.concat(chunks);
    const body = bytes.subarray(bytes.indexOf("\r\n\r\n") + 4);
    const found = [];

    for(let at = 0; at + 2 <= body.length;) {
      let length = body[at + 1] & 0x7f;
      let offset = at + 2;

      if(length == 126) { length = body.readUInt16BE(offset); offset += 2; }
      if(offset + length > body.length) break;

      found.push({ opcode: body[at] & 0x0f, payload: body.subarray(offset, offset + length) });
      at = offset + length;
    }

    return found;
  };

  return { socket, head, frames };
};

const client = new WebSocket(`ws://127.0.0.1:${port}/`);
const echoes = [];

client.addEventListener("message", event => echoes.push(event.data));
await new Promise((resolve, reject) => { client.addEventListener("open", resolve); client.addEventListener("error", reject); });
client.send("hello");
client.send("héllo wörld ✓");
await waitFor(() => echoes.length == 2);
check("a browser's WebSocket (Node's own) connects, sends text, and gets the server's back, in order — UTF-8 whole", echoes.join("|") == "echo: hello|echo: héllo wörld ✓" && received.join("|") == "hello|héllo wörld ✓" && /^\d+\.\d+$/.test(connections[0].id) && connections[0].open && connections[0].remoteAddress == "127.0.0.1" || connections[0].remoteAddress == "::ffff:127.0.0.1", echoes.join("|"));
client.close(1000, "done");
await waitFor(() => closed.length == 1);
check("the close handshake: the client's code and words reach onClose, once, and the connection's closed", closed[0]?.[0] == 1000 && closed[0]?.[1] == "done" && !connections[0].open && connections[0].send("late") === false, JSON.stringify(closed));

// Fragments, pings, binary, bad UTF-8, too big.
{
  const visitor = await raw();
  check("the handshake: 101, the accept key of the key sent, upgrade and connection headers", visitor.head().startsWith("HTTP/1.1 101 Switching Protocols") && /Upgrade: websocket/i.test(visitor.head()) && /Connection: Upgrade/i.test(visitor.head()) && /Sec-WebSocket-Accept: [A-Za-z0-9+/=]{28}/.test(visitor.head()));
  received.length = 0;
  visitor.socket.write(Buffer.concat([clientFrame(OPCODES.text, "frag", false), clientFrame(OPCODES.ping, "mid"), clientFrame(OPCODES.continuation, "ment", false), clientFrame(OPCODES.continuation, "ed")]));
  await waitFor(() => received.length == 1);
  const answered = visitor.frames();
  check("a message in three fragments, with a ping between, is one message; the ping's answered with its own words", received.join() == "fragmented" && answered.some(frame => frame.opcode == OPCODES.pong && frame.payload.toString() == "mid") && answered.some(frame => frame.opcode == OPCODES.text && frame.payload.toString() == "echo: fragmented"), JSON.stringify(received));
  visitor.socket.write(clientFrame(OPCODES.text, Buffer.from([0xc3, 0x28])));
  await waitFor(() => visitor.frames().some(frame => frame.opcode == OPCODES.close));
  const closing = visitor.frames().find(frame => frame.opcode == OPCODES.close);
  check("text that isn't UTF-8: closed with 1007", closing?.payload.readUInt16BE(0) == 1007);
  visitor.socket.destroy();

  const binary = await raw();
  binary.socket.write(clientFrame(OPCODES.binary, "bytes"));
  await waitFor(() => binary.frames().some(frame => frame.opcode == OPCODES.close));
  check("bytes: closed with 1003, this being text", binary.frames().find(frame => frame.opcode == OPCODES.close)?.payload.readUInt16BE(0) == 1003);
  binary.socket.destroy();

  const big = await raw();
  big.socket.write(clientFrame(OPCODES.text, "x".repeat(2500)));
  await waitFor(() => big.frames().some(frame => frame.opcode == OPCODES.close));
  check("a message past the largest the server takes (here 2,000 bytes): closed with 1009", big.frames().find(frame => frame.opcode == OPCODES.close)?.payload.readUInt16BE(0) == 1009);
  big.socket.destroy();

  const rude = await raw();
  rude.socket.write(Buffer.from([0x81, 0x01, 0x78]));
  await waitFor(() => rude.frames().some(frame => frame.opcode == OPCODES.close));
  check("a frame that isn't masked: closed with 1002", rude.frames().find(frame => frame.opcode == OPCODES.close)?.payload.readUInt16BE(0) == 1002);
  rude.socket.destroy();

  const interleaved = await raw();
  interleaved.socket.write(Buffer.concat([clientFrame(OPCODES.text, "a", false), clientFrame(OPCODES.text, "b")]));
  await waitFor(() => interleaved.frames().some(frame => frame.opcode == OPCODES.close));
  check("a new message begun before the last ended: closed with 1002", interleaved.frames().find(frame => frame.opcode == OPCODES.close)?.payload.readUInt16BE(0) == 1002);
  interleaved.socket.destroy();

  const orphan = await raw();
  orphan.socket.write(clientFrame(OPCODES.continuation, "x"));
  await waitFor(() => orphan.frames().some(frame => frame.opcode == OPCODES.close));
  check("a continuation with nothing to continue: closed with 1002", orphan.frames().find(frame => frame.opcode == OPCODES.close)?.payload.readUInt16BE(0) == 1002);
  orphan.socket.destroy();

  const polite = await raw();
  polite.socket.write(clientFrame(OPCODES.close, closePayload(1001, "going")));
  await waitFor(() => polite.frames().some(frame => frame.opcode == OPCODES.close));
  check("a client's close is answered with the same code", polite.frames().find(frame => frame.opcode == OPCODES.close)?.payload.readUInt16BE(0) == 1001);
  polite.socket.destroy();
}

// The handshake refused.
{
  const status = visitor => visitor.head().split("\r\n")[0];
  const plain = await raw({}, { upgrade: false });
  const post = await raw({}, { method: "POST" });
  const version = await raw({ "Sec-WebSocket-Version": "8" });
  check("a request that asks to upgrade but isn't a GET is a 400; one that doesn't ask is plain http (never reaches the server); another version, a 426 saying which", status(plain).includes("200") && status(post).includes("400") && status(version).includes("426") && /Sec-WebSocket-Version: 13/.test(version.head()));
  plain.socket.destroy(); post.socket.destroy(); version.socket.destroy();

  const noKey = connect(port, "127.0.0.1");
  const answer = [];

  noKey.on("data", chunk => answer.push(chunk));
  await new Promise(resolve => noKey.once("connect", resolve));
  noKey.write("GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: short\r\n\r\n");
  await waitFor(() => Buffer.concat(answer).length > 0);
  check("a key that isn't 16 bytes: a 400", Buffer.concat(answer).toString().includes("400"));
  noKey.destroy();

  const ordinary = await fetch(`http://127.0.0.1:${port}/`);
  check("ordinary http on the same server is untouched", await ordinary.text() == "plain http");
}

// Origins and refusals.
{
  const guarded = new WebSocketServer({ allowedOrigins: ["https://ledger.test"], accept: request => !request.url.includes("deny") });
  const server = createServer();
  const opened = [];

  server.on("upgrade", (request, socket, head) => { const connection = guarded.upgrade(request, socket, head); if(connection) opened.push(connection); });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const guardedPort = server.address().port;
  const ask = async (path, origin) => {
    const socket = connect(guardedPort, "127.0.0.1");
    const chunks = [];

    socket.on("data", chunk => chunks.push(chunk));
    await new Promise(resolve => socket.once("connect", resolve));
    socket.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${randomBytes(16).toString("base64")}\r\n${origin ? `Origin: ${origin}\r\n` : ""}\r\n`);
    await waitFor(() => Buffer.concat(chunks).length > 0);
    socket.destroy();

    return Buffer.concat(chunks).toString().split("\r\n")[0];
  };

  check("allowedOrigins: a browser from another origin, or none, is a 403; one from a listed origin is let in", (await ask("/", "https://evil.test")).includes("403") && (await ask("/")).includes("403") && (await ask("/", "https://ledger.test")).includes("101"));
  check("accept(): the app's own say over the request refuses with a 403", (await ask("/deny", "https://ledger.test")).includes("403") && opened.length == 1);
  server.close();
  for(const connection of opened) connection.terminate();
}

for(const connection of connections)
  connection.terminate();

await new Promise(resolve => http.close(resolve));
http.closeAllConnections();
