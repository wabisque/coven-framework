import { connect as connectPlain, isIP, type Socket } from "node:net";
import { connect as connectTls, type TLSSocket } from "node:tls";
import type { SmtpReply } from "#mail";
import SmtpError from "#mail/SmtpError";

// One conversation with an SMTP server (H21): lines in, lines out. A reply is its code and its lines — `250-` lines
// continue it and `250 ` ends it — read one at a time, each within the time allowed.
export default class SmtpConnection {
  private socket: Socket | TLSSocket;
  private readonly timeout: number;
  private buffer = "";
  private readonly lines: string[] = [];
  private failure: Error | null = null;
  private waiting: { resolve: (line: string) => void; reject: (error: Error) => void } | null = null;

  private constructor(socket: Socket | TLSSocket, timeout: number) {
    this.socket = socket;
    this.timeout = timeout;

    this.listen(socket);
  }

  // Connects to the server, in TLS from the start (port 465) or not.
  static async open(host: string, port: number, options: { tls: boolean; verifyPeer: boolean; timeout: number }): Promise<SmtpConnection> {
    const socket = await new Promise<Socket | TLSSocket>((resolve, reject) => {
      const made = options.tls
        ? connectTls({ host, port, servername: isIP(host) ? undefined : host, rejectUnauthorized: options.verifyPeer }, () => resolve(made))
        : connectPlain({ host, port }, () => resolve(made));
      const timer = setTimeout(() => made.destroy(new SmtpError(`Connecting to ${host}:${port} took more than ${options.timeout / 1000} seconds.`)), options.timeout);

      made.once("error", reject);
      made.once("close", () => clearTimeout(timer));
      made.once("connect", () => clearTimeout(timer));
    }).catch((error: unknown) => {
      throw error instanceof SmtpError ? error : new SmtpError(`Couldn't connect to ${host}:${port}: ${error instanceof Error ? error.message : String(error)}`, null, { cause: error });
    });

    return new SmtpConnection(socket, options.timeout);
  }

  // The server's next reply.
  async reply(): Promise<SmtpReply> {
    const lines: string[] = [];

    for(;;) {
      const line = await this.line();
      const match = /^(\d{3})([ -]?)(.*)$/.exec(line);

      if(!match)
        throw new SmtpError(`The server's answer isn't SMTP's: "${line.slice(0, 80)}".`);

      lines.push(match[3] ?? "");

      if(match[2] != "-")
        return { code: Number(match[1]), lines };
    }
  }

  // Sends a line, and reads the reply: an error, with the server's words, unless its code is one of those expected.
  async command(line: string, expected: readonly number[]): Promise<SmtpReply> {
    await this.write(`${line}\r\n`);

    return this.expect(await this.reply(), expected, line);
  }

  // The reply, if its code is one of those expected; else an error saying what it answered, and to what.
  expect(reply: SmtpReply, expected: readonly number[], after: string): SmtpReply {
    if(!expected.includes(reply.code))
      throw new SmtpError(`The server answered ${reply.code} ${reply.lines.join(" ")} to ${after.split(" ")[0]}`.trim(), reply.code);

    return reply;
  }

  write(text: string): Promise<void> {
    return new Promise((resolve, reject) => this.socket.write(text, (error) => error ? reject(new SmtpError(`Writing to the server failed: ${error.message}`, null, { cause: error })) : resolve()));
  }

  // Carries on in TLS over the same connection, after the server's 220 to STARTTLS.
  async upgrade(host: string, verifyPeer: boolean): Promise<void> {
    const raw = this.socket;

    raw.removeAllListeners("data");
    raw.removeAllListeners("error");
    raw.removeAllListeners("close");

    this.buffer = "";
    this.lines.length = 0;

    const secure = connectTls({ socket: raw, servername: isIP(host) ? undefined : host, rejectUnauthorized: verifyPeer });

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => secure.destroy(new SmtpError("Starting TLS took too long.")), this.timeout);

      secure.once("secureConnect", () => {
        clearTimeout(timer);
        resolve();
      });
      secure.once("error", (error) => {
        clearTimeout(timer);
        reject(error instanceof SmtpError ? error : new SmtpError(`Starting TLS failed: ${error.message}`, null, { cause: error }));
      });
    });

    this.socket = secure;
    this.listen(secure);
  }

  destroy(): void {
    this.socket.destroy();
  }

  private listen(socket: Socket | TLSSocket): void {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => {
      this.buffer += chunk;

      const parts = this.buffer.split(/\r?\n/);

      this.buffer = parts.pop() ?? "";

      for(const line of parts) {
        if(this.waiting) {
          const { resolve } = this.waiting;

          this.waiting = null;
          resolve(line);
        } else
          this.lines.push(line);
      }
    });
    socket.on("error", (error) => this.fail(new SmtpError(`The connection failed: ${error.message}`, null, { cause: error })));
    socket.on("close", () => this.fail(new SmtpError("The server closed the connection.")));
  }

  private fail(error: Error): void {
    this.failure ??= error;

    if(this.waiting) {
      const { reject } = this.waiting;

      this.waiting = null;
      reject(this.failure);
    }
  }

  private line(): Promise<string> {
    const queued = this.lines.shift();

    if(queued !== undefined)
      return Promise.resolve(queued);

    if(this.failure)
      return Promise.reject(this.failure);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting = null;
        this.socket.destroy();
        reject(new SmtpError(`The server didn't answer in ${this.timeout / 1000} seconds.`));
      }, this.timeout);

      this.waiting = {
        resolve: (line) => {
          clearTimeout(timer);
          resolve(line);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      };
    });
  }
}
