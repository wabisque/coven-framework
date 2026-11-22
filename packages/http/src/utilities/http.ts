import { createServer } from "node:http";
import { bindingKey } from "@hex-js/container";
import type { Application } from "@hex-js/foundation";
import type { HttpErrorOptions, HttpServer, RequestHandler, ServeOptions } from "#http";
import HttpError from "#http/HttpError";
import HttpKernel from "#http/HttpKernel";

// What answers the app's requests when serve() isn't given a handler: RoutingServiceProvider binds the router
// to it (H3).
export const HTTP_HANDLER = bindingKey<RequestHandler>("http.handler");

export { USER_RESOLVER } from "#internal/http";

// Stops a request with an HTTP error, as Laravel's abort(): `abort(404)`, `abort(403, "Not yours.")`.
export function abort(status: number, message?: string, options: HttpErrorOptions = {}): never {
  throw new HttpError(status, message, options);
}

// Serves the app over node:http (H2): boots it, then listens, answering each request with an HttpKernel and
// the handler given, or the one bound to HTTP_HANDLER.
// It gives back the port it listens on (the free one, for port 0) and close(), which the app runs when it
// terminates too.
export async function serve(app: Application, options: ServeOptions): Promise<HttpServer> {
  const port = options.port ?? 3000;

  if(!Number.isInteger(port) || port < 0 || port > 65_535)
    throw new RangeError("port must be an integer between 0 and 65535.");

  const handler = options.handler ?? (app.has(HTTP_HANDLER) ? app.make(HTTP_HANDLER) : null);

  if(!handler)
    throw new Error("serve() has nothing to answer requests with: register RoutingServiceProvider, or give it a handler.");

  const kernel = new HttpKernel(app, handler, options);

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
