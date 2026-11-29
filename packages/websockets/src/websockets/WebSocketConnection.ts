import type { Duplex } from "node:stream";
import { randomInt } from "node:crypto";
import { closePayload, encodeFrame, FrameParser, OPCODES, WebSocketProtocolError } from "#internal/frames";

// One client's connection (H38), once the handshake's done: text in, text out. `onMessage` gets each whole message — fragments put together, UTF-8
// checked — and `onClose` the code and the words once, whoever closed it. A client that breaks the protocol is told why and closed (1002, 1007, 1009),
// as is one that sends binary (1003: this carries text). Pings are answered. It doesn't keep a client that doesn't answer a close.
export default class WebSocketConnection {
  readonly id: string;
  readonly remoteAddress: string | undefined;
  onMessage: (text: string) => void = () => {};
  onClose: (code: number, reason: string) => void = () => {};
  private readonly socket: Duplex;
  private readonly parser: FrameParser;
  private readonly maxPayload: number;
  private readonly decoder = new TextDecoder("utf-8", { fatal: true });
  private fragments: Buffer[] = [];
  private fragmentBytes = 0;
  private state: "open" | "closing" | "closed" = "open";
  private told = false;

  constructor(socket: Duplex, maxPayload: number, remoteAddress?: string) {
    this.socket = socket;
    this.maxPayload = maxPayload;
    this.parser = new FrameParser(maxPayload);
    this.remoteAddress = remoteAddress;
    this.id = `${randomInt(1, 2_000_000_000)}.${randomInt(1, 2_000_000_000)}`;

    socket.on("data", (chunk: Buffer) => this.receive(chunk));
    socket.on("close", () => this.finished(1006, "The connection was lost."));
    socket.on("error", () => this.finished(1006, "The connection failed."));
  }

  get open(): boolean {
    return this.state == "open";
  }

  // Sends a message; whether it could, the connection being open.
  send(text: string): boolean {
    if(this.state != "open")
      return false;

    this.socket.write(encodeFrame(OPCODES.text, Buffer.from(text, "utf8")));

    return true;
  }

  // Asks the client to close, with a code (1000 normal) and words; the connection is closed once it's answered, or in five seconds.
  close(code = 1000, reason = ""): void {
    if(this.state != "open")
      return;

    this.state = "closing";
    this.socket.write(encodeFrame(OPCODES.close, closePayload(code, reason)));
    setTimeout(() => this.terminate(), 5000).unref();
  }

  // Says no more and, if the client doesn't close its side, closes it after a second.
  private end(): void {
    this.socket.end();
    setTimeout(() => this.socket.destroy(), 1000).unref();
  }

  // Ends the connection now.
  terminate(): void {
    this.socket.destroy();
  }

  // The bytes a client sent, as frames; what they say, done.
  receive(chunk: Buffer): void {
    try {
      for(const frame of this.parser.push(chunk))
        this.handle(frame.fin, frame.opcode, frame.payload);
    } catch(error) {
      const code = error instanceof WebSocketProtocolError ? error.code : 1011;

      this.close(code, error instanceof Error ? error.message : "Something went wrong.");
      this.end();
    }
  }

  private handle(fin: boolean, opcode: number, payload: Buffer): void {
    switch(opcode) {
      case OPCODES.ping:
        if(this.state == "open")
          this.socket.write(encodeFrame(OPCODES.pong, payload));

        return;
      case OPCODES.pong:
        return;
      case OPCODES.close: {
        const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1005;
        const reason = payload.length > 2 ? payload.subarray(2).toString("utf8") : "";

        if(this.state == "open") {
          this.state = "closing";
          this.socket.write(encodeFrame(OPCODES.close, payload.length >= 2 ? closePayload(code) : Buffer.alloc(0)));
        }

        this.finished(code, reason);
        this.end();

        return;
      }
      case OPCODES.binary:
        throw new WebSocketProtocolError(1003, "This takes text, not bytes.");
      case OPCODES.text:
        if(this.fragments.length)
          throw new WebSocketProtocolError(1002, "A new message began before the last one ended.");

        break;
      case OPCODES.continuation:
        if(!this.fragments.length)
          throw new WebSocketProtocolError(1002, "A continuation had nothing to continue.");

        break;
    }

    this.fragments.push(payload);
    this.fragmentBytes += payload.length;

    if(this.fragmentBytes > this.maxPayload)
      throw new WebSocketProtocolError(1009, "A message was too big.");

    if(!fin)
      return;

    const whole = Buffer.concat(this.fragments);

    this.fragments = [];
    this.fragmentBytes = 0;

    let text: string;

    try {
      text = this.decoder.decode(whole);
    } catch {
      throw new WebSocketProtocolError(1007, "A message wasn't UTF-8.");
    }

    if(this.state == "open")
      this.onMessage(text);
  }

  private finished(code: number, reason: string): void {
    if(this.told)
      return;

    this.told = true;
    this.state = "closed";
    this.onClose(code, reason);
  }
}
