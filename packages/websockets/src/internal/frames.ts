import { createHash } from "node:crypto";

// RFC 6455's frames (H38): what a WebSocket's bytes are, read and written. Nothing here knows of sockets; it's bytes in and frames out.

export const OPCODES = { continuation: 0x0, text: 0x1, binary: 0x2, close: 0x8, ping: 0x9, pong: 0xa } as const;

// What a server answers a handshake's key with: the key and a GUID RFC 6455 fixes, hashed.
export function acceptKey(key: string): string {
  return createHash("sha1").update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
}

// A frame a server writes: not masked (only a client masks), its length in the fewest bytes that hold it.
export function encodeFrame(opcode: number, payload: Buffer, fin = true): Buffer {
  const length = payload.length;
  const first = (fin ? 0x80 : 0) | opcode;

  if(length < 126)
    return Buffer.concat([Buffer.from([first, length]), payload]);

  if(length < 65_536) {
    const header = Buffer.alloc(4);

    header[0] = first;
    header[1] = 126;
    header.writeUInt16BE(length, 2);

    return Buffer.concat([header, payload]);
  }

  const header = Buffer.alloc(10);

  header[0] = first;
  header[1] = 127;
  header.writeBigUInt64BE(BigInt(length), 2);

  return Buffer.concat([header, payload]);
}

// A close frame's payload: the status code, then why, in words.
export function closePayload(code: number, reason = ""): Buffer {
  const text = Buffer.from(reason, "utf8").subarray(0, 123);
  const payload = Buffer.alloc(2 + text.length);

  payload.writeUInt16BE(code, 0);
  text.copy(payload, 2);

  return payload;
}

// What's wrong with what a client sent, and the close code to say so with: 1002 a protocol error, 1003 data of a kind it won't take, 1007 text
// that isn't UTF-8, 1009 a message too big.
export class WebSocketProtocolError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);

    this.code = code;
  }
}

export interface Frame {
  readonly fin: boolean;
  readonly opcode: number;
  readonly payload: Buffer;
}

// Reads frames from the bytes a client sends, as they arrive in whatever pieces: a frame split between two chunks waits for the rest; two in one
// chunk are two frames. A client's frames must be masked, its control frames short and whole, its reserved bits unset, and no frame's payload
// more than `maxPayload`, or it's a WebSocketProtocolError to close with.
export class FrameParser {
  private buffer: Buffer = Buffer.alloc(0);
  private readonly maxPayload: number;

  constructor(maxPayload: number) {
    this.maxPayload = maxPayload;
  }

  push(chunk: Buffer): Frame[] {
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;

    const frames: Frame[] = [];

    for(;;) {
      const frame = this.next();

      if(!frame)
        return frames;

      frames.push(frame);
    }
  }

  private next(): Frame | null {
    const buffer = this.buffer;

    if(buffer.length < 2)
      return null;

    const first = buffer[0] ?? 0;
    const second = buffer[1] ?? 0;
    const fin = (first & 0x80) != 0;
    const opcode = first & 0x0f;
    const masked = (second & 0x80) != 0;
    let length = second & 0x7f;
    let offset = 2;

    if((first & 0x70) != 0)
      throw new WebSocketProtocolError(1002, "A frame used a reserved bit.");

    if(!masked)
      throw new WebSocketProtocolError(1002, "A client's frames must be masked.");

    if(opcode > 0xa || (opcode > 0x2 && opcode < 0x8))
      throw new WebSocketProtocolError(1002, `Opcode ${opcode} isn't one.`);

    if(opcode >= 0x8 && (!fin || length > 125))
      throw new WebSocketProtocolError(1002, "A control frame must be whole and no more than 125 bytes.");

    if(length == 126) {
      if(buffer.length < 4)
        return null;

      length = buffer.readUInt16BE(2);
      offset = 4;
    } else if(length == 127) {
      if(buffer.length < 10)
        return null;

      const big = buffer.readBigUInt64BE(2);

      if(big > BigInt(this.maxPayload))
        throw new WebSocketProtocolError(1009, "A message was too big.");

      length = Number(big);
      offset = 10;
    }

    if(length > this.maxPayload)
      throw new WebSocketProtocolError(1009, "A message was too big.");

    if(buffer.length < offset + 4 + length)
      return null;

    const mask = buffer.subarray(offset, offset + 4);
    const payload = Buffer.from(buffer.subarray(offset + 4, offset + 4 + length));

    for(let index = 0; index < length; index++)
      payload[index] = (payload[index] ?? 0) ^ (mask[index % 4] ?? 0);

    this.buffer = buffer.subarray(offset + 4 + length);

    return { fin, opcode, payload };
  }
}
