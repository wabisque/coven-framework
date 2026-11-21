import { createServer } from "node:http";
import type { Application } from "@hex-js/foundation";
import type { HttpServer, ServeOptions } from "#http";
import HttpKernel from "#http/HttpKernel";

// Serves the app over node:http (H2): boots it, then listens, answering each request with an HttpKernel.
// It gives back the port it listens on (the free one, for port 0) and close(), which the app runs when it
// terminates too.
export async function serve(app: Application, options: ServeOptions): Promise<HttpServer> {
  const port = options.port ?? 3000;

  if(!Number.isInteger(port) || port < 0 || port > 65_535)
    throw new RangeError("port must be an integer between 0 and 65535.");

  const kernel = new HttpKernel(app, options.handler, options);

  await app.boot();

  // A response that couldn't be sent at all leaves the connection broken; it's closed.
  const server = createServer((incoming, outgoing) => {
    kernel.handle(incoming, outgoing).catch(error => {
      outgoing.destroy(error instanceof Error ? error : new Error("The response couldn't be sent."));
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen({ port, host: options.host }, () => {
      server.removeListener("error", reject);
      resolve();
    });
  });

  const address = server.address();

  if(address === null || typeof address == "string") {
    server.close();
    throw new Error("The HTTP server didn't listen on a TCP port.");
  }

  let closing: Promise<void> | null = null;

  // Stops listening, closes idle connections at once, and waits for the requests being answered.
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
