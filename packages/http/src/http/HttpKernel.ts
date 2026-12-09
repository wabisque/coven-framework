import type { IncomingMessage, ServerResponse } from "node:http";
import { finished } from "node:stream/promises";
import { Config } from "@coven-js/config";
import type { Application } from "@coven-js/foundation";
import type { HttpKernelOptions, RequestHandler, RequestLogSettings, UploadSettings } from "#http";
import Request from "#http/Request";
import TrustedProxies from "#http/TrustedProxies";
import type Response from "#http/Response";
import { answerOf, discardUploads, errorHandlerOf, logRequest, requestLogOf, runWithRequest, terminatorsOf, uploadLimitsOf } from "#internal/http";

// Answers each request (H2): a container scope of its own, its Request read and bound in it, the handler
// run — as the current request (H20), which currentRequest() finds through whatever it awaits — and what it
// gives back sent. An error that reaches it is the app's ErrorHandler's to report and
// render (H5) — the router's middleware stack renders its own before they get here. Every response carries the request's id (`X-Request-Id`, H34),
// and once it has gone, one line is logged for it if `logging.requests` says to: its method, path, status and time. Then what was asked to
// run then (terminable middleware, H4) runs, each error reported.
export default class HttpKernel {
  private readonly app: Application;
  private readonly handler: RequestHandler;
  private readonly maxBodyBytes: number;
  private readonly uploads: Required<UploadSettings>;
  private requestLog: RequestLogSettings | null = null;
  private readonly proxies: TrustedProxies | null;

  constructor(app: Application, handler: RequestHandler, options: HttpKernelOptions = {}) {
    this.app = app;
    this.handler = handler;
    this.maxBodyBytes = options.maxBodyBytes ?? 1_048_576;
    this.uploads = uploadLimitsOf(options.uploads);
    this.proxies = options.trustedProxies === undefined ? null : new TrustedProxies(options.trustedProxies);

    if(!Number.isSafeInteger(this.maxBodyBytes) || this.maxBodyBytes < 0)
      throw new RangeError("maxBodyBytes must be a non-negative safe integer.");
  }

  async handle(incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> {
    const started = performance.now();
    const scope = this.app.scope();
    const errorHandler = errorHandlerOf(scope);
    let request: Request | null = null;
    let response: Response;

    try {
      const current = new Request(incoming);

      current.trust(this.proxies);

      request = current;
      await current.load(this.maxBodyBytes, this.uploads);
      scope.instance(Request, current);
      response = await runWithRequest(current, scope, async () => {
        return answerOf(await this.handler(current, scope), current);
      });
    } catch(error) {
      response = errorHandler.handle(error, request);
    }

    // Whatever the request's uploads left on disk goes when it's been answered, however it ended (H67).
    try {
      if(request)
        response.header("X-Request-Id", request.id);

      try {
        response.send(outgoing, incoming.method);
      } catch(error) {
        // A response node:http won't send (a header with a line break in it): a 500 instead, if nothing's gone.
        if(outgoing.headersSent)
          throw error;

        errorHandler.handle(error, request).send(outgoing, incoming.method);
      }

      if(request)
        this.log(scope, request, response.status(), Math.round(performance.now() - started));

      if(request)
        await this.terminate(request, outgoing, error => errorHandler.report(error));
    } finally {
      if(request)
        await discardUploads(request).catch(error => errorHandler.report(error));
    }
  }

  // The request's line, if the app logs them; a failure to log is the log's, never the response's, which has gone.
  private log(scope: Application | ReturnType<Application["scope"]>, request: Request, status: number, milliseconds: number): void {
    try {
      this.requestLog ??= requestLogOf(this.app.has(Config) ? this.app.make(Config).get("logging.requests") : undefined);
      logRequest(scope, this.requestLog, request, status, milliseconds);
    } catch(error) {
      process.stderr.write(`The request wasn't logged: ${error instanceof Error ? error.message : String(error)}\n`);
    }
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
