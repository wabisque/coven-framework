import { createServer } from "node:http";
import type { Application } from "@hex-js/foundation";
import HttpKernel from "#http/HttpKernel";
import type { ServeOptions } from "#http";

export async function serve(app: Application, options: ServeOptions): Promise<{ port: number; close: () => Promise<void> }> {
  const port = options.port ?? 3000;

  if(!Number.isInteger(port) || port < 0 || port > 65_535)
    throw new RangeError("port must be an integer between 0 and 65535.");

  const kernel = new HttpKernel(app, options.handler, options);

  await app.boot();

  const server = createServer((incoming, outgoing) => {
    void kernel.handle(incoming, outgoing).catch(error => {
      outgoing.destroy(error instanceof Error ? error : new Error("The HTTP response could not be sent."));
    });
  });

  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => {
      server.removeListener("listening", onListening);
      reject(error);
    };
    const onListening = () => {
      server.removeListener("error", onError);
      resolve();
    };

    server.once("error", onError);
    server.once("listening", onListening);

    if(options.host)
      server.listen(port, options.host);
    else
      server.listen(port);
  });

  const address = server.address();

  if(address === null || typeof address == "string") {
    await new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
    throw new Error("The HTTP server did not bind to a TCP port.");
  }

  let closing: Promise<void> | null = null;
  const close = () => {
    closing ??= new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
      server.closeIdleConnections();
    });

    return closing;
  };

  app.terminating(close);

  return { port: address.port, close };
}
