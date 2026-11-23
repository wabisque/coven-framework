import type { IncomingMessage, ServerResponse } from "node:http";
import { finished } from "node:stream/promises";
import type { Application } from "@hex-js/foundation";
import type { HttpKernelOptions, RequestHandler } from "#http";
import Request from "#http/Request";
import type Response from "#http/Response";
import { answerOf, errorHandlerOf, runWithRequest, terminatorsOf } from "#internal/http";

// Answers each request (H2): a container scope of its own, its Request read and bound in it, the handler
// run — as the current request (H20), which currentRequest() finds through whatever it awaits — and what it
// gives back sent. An error that reaches it is the app's ErrorHandler's to report and
// render (H5) — the router's middleware stack renders its own before they get here. Once the response has
// gone, what was asked to run then (terminable middleware, H4) runs, each error reported.
export default class HttpKernel {
  private readonly app: Application;
  private readonly handler: RequestHandler;
  private readonly maxBodyBytes: number;

  constructor(app: Application, handler: RequestHandler, options: HttpKernelOptions = {}) {
    this.app = app;
    this.handler = handler;
    this.maxBodyBytes = options.maxBodyBytes ?? 1_048_576;

    if(!Number.isSafeInteger(this.maxBodyBytes) || this.maxBodyBytes < 0)
      throw new RangeError("maxBodyBytes must be a non-negative safe integer.");
  }

  async handle(incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> {
    const scope = this.app.scope();
    const errorHandler = errorHandlerOf(scope);
    let request: Request | null = null;
    let response: Response;

    try {
      const current = new Request(incoming);

      request = current;
      await current.load(this.maxBodyBytes);
      scope.instance(Request, current);
      response = await runWithRequest(current, scope, async () => {
        return answerOf(await this.handler(current, scope), current);
      });
    } catch(error) {
      response = errorHandler.handle(error, request);
    }

    try {
      response.send(outgoing, incoming.method);
    } catch(error) {
      // A response node:http won't send (a header with a line break in it): a 500 instead, if nothing's gone.
      if(outgoing.headersSent)
        throw error;

      errorHandler.handle(error, request).send(outgoing, incoming.method);
    }

    if(request)
      await this.terminate(request, outgoing, error => errorHandler.report(error));
  }

  // Runs what was to run once the response had gone, in order, after it has (or the connection closed).
  private async terminate(request: Request, outgoing: ServerResponse, report: (error: unknown) => void) {
    const terminators = terminatorsOf(request);

    if(!terminators.length)
      return;

    await finished(outgoing).catch(() => {});

    for(const terminator of terminators) {
      try {
        await terminator();
      } catch(error) {
        report(error);
      }
    }
  }
}
