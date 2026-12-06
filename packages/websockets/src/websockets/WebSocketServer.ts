import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import type { WebSocketServerOptions } from "#websockets";
import WebSocketConnection from "#websockets/WebSocketConnection";
import { acceptKey } from "#internal/frames";

// The handshake of a WebSocket (H38), RFC 6455's: a browser asks to upgrade a GET (`Upgrade: websocket`, version 13, a key), and the server answers 101
// with the key hashed, after which the connection speaks frames. This is the part of an http server's `upgrade` event that does that: given the request
// and its socket, it checks them, answers, and gives back the connection — or answers 400, 403 or 426 and gives back none. It doesn't listen on a port
// or route a path; whatever owns the http server does.
export default class WebSocketServer {
  private readonly maxPayload: number;
  private readonly allowedOrigins: readonly string[];
  private readonly accept: ((request: IncomingMessage) => boolean) | null;

  constructor(options: WebSocketServerOptions = {}) {
    this.maxPayload = options.maxPayload ?? 65_536;
    this.allowedOrigins = options.allowedOrigins ?? [];
    this.accept = options.accept ?? null;
  }

  upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): WebSocketConnection | null {
    const refuse = (status: string, message: string, extra = "") => {
      socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Type: text/plain\r\nContent-Length: ${Buffer.byteLength(message)}\r\n${extra}\r\n${message}`);
      socket.destroy();

      return null;
    };
    const key = request.headers["sec-websocket-key"];

    if(request.method != "GET" || String(request.headers.upgrade ?? "").toLowerCase() != "websocket" || !String(request.headers.connection ?? "").toLowerCase().split(/\s*,\s*/).includes("upgrade"))
      return refuse("400 Bad Request", "This is a WebSocket endpoint: ask to upgrade a GET.");

    if(request.headers["sec-websocket-version"] != "13")
      return refuse("426 Upgrade Required", "WebSocket version 13 only.", "Sec-WebSocket-Version: 13\r\n");

    if(typeof key != "string" || Buffer.from(key, "base64").length != 16)
      return refuse("400 Bad Request", "The Sec-WebSocket-Key isn't a 16-byte key.");

    const origin = request.headers.origin;

    if(this.allowedOrigins.length && (typeof origin != "string" || !this.allowedOrigins.includes(origin)))
      return refuse("403 Forbidden", "That origin may not connect.");

    if(this.accept && !this.accept(request))
      return refuse("403 Forbidden", "This connection isn't accepted.");

    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`);

    if("setNoDelay" in socket && typeof socket.setNoDelay == "function")
      socket.setNoDelay(true);

    const connection = new WebSocketConnection(socket, this.maxPayload, request.socket.remoteAddress);

    // Bytes that came with the handshake's request are the first frames.
    if(head.length)
      connection.receive(head);

    return connection;
  }
}
