import type { IncomingMessage, ServerResponse } from "node:http";
import { finished } from "node:stream/promises";
import type { Application } from "@hex-js/foundation";
import type { HttpKernelOptions, RequestHandler } from "#http";
import HttpException from "#http/HttpException";
import Request from "#http/Request";
import Response from "#http/Response";
import { terminatorsOf, toResponse } from "#internal/http";

// Answers each request (H2): a container scope of its own, its Request read and bound in it, the handler
// run, and what it gives back sent. An HttpException is sent as its status and message; anything else is
// reported and answered with a 500 that says nothing of it. Once the response has gone, what was asked to run
// then (terminable middleware, H4) runs, each error reported.
export default class HttpKernel {
  private readonly app: Application;
  private readonly handler: RequestHandler;
  private readonly maxBodyBytes: number;
  private readonly report: (error: unknown) => void;

  constructor(app: Application, handler: RequestHandler, options: HttpKernelOptions = {}) {
    this.app = app;
    this.handler = handler;
    this.maxBodyBytes = options.maxBodyBytes ?? 1_048_576;
    this.report = options.report ?? (error => console.error(error));

    if(!Number.isSafeInteger(this.maxBodyBytes) || this.maxBodyBytes < 0)
      throw new RangeError("maxBodyBytes must be a non-negative safe integer.");
  }

  async handle(incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> {
    let request: Request | null = null;
    let response: Response;

    try {
      const scope = this.app.scope();

      request = new Request(incoming);
      await request.load(this.maxBodyBytes);
      scope.instance(Request, request);
      response = toResponse(await this.handler(request, scope));
    } catch(error) {
      response = this.renderError(error);
    }

    try {
      response.send(outgoing, incoming.method);
    } catch(error) {
      // A response node:http won't send (a header with a line break in it): a 500 instead, if nothing's gone.
      if(outgoing.headersSent)
        throw error;

      this.renderError(error).send(outgoing, incoming.method);
    }

    if(request)
      await this.terminate(request, outgoing);
  }

  // Runs what was to run once the response had gone, in order, after it has (or the connection closed).
  private async terminate(request: Request, outgoing: ServerResponse) {
    const terminators = terminatorsOf(request);

    if(!terminators.length)
      return;

    await finished(outgoing).catch(() => {});

    for(const terminator of terminators) {
      try {
        await terminator();
      } catch(error) {
        this.report(error);
      }
    }
  }

  // The response for an error; step 5's exception handler takes this over (H5).
  private renderError(error: unknown): Response {
    if(error instanceof HttpException) {
      const response = Response.json({ message: error.message }, error.status);

      for(const [name, value] of Object.entries(error.headers))
        response.header(name, value);

      return response;
    }

    this.report(error);

    return Response.json({ message: "Internal Server Error" }, 500);
  }
}
