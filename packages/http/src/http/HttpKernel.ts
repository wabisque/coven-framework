import type { IncomingMessage, ServerResponse } from "node:http";
import type { Application } from "@hex-js/foundation";
import HttpError from "#http/HttpError";
import Request from "#http/Request";
import Response from "#http/Response";
import type { HttpKernelOptions, RequestHandler } from "#http";
import { toResponse } from "#internal/http";

export default class HttpKernel {
  private readonly app;
  private readonly handler;
  private readonly maxBodyBytes;

  constructor(app: Application, handler: RequestHandler, options: HttpKernelOptions = {}) {
    this.app = app;
    this.handler = handler;
    this.maxBodyBytes = options.maxBodyBytes ?? 1_048_576;

    if(!Number.isSafeInteger(this.maxBodyBytes) || this.maxBodyBytes < 0)
      throw new RangeError("maxBodyBytes must be a non-negative safe integer.");
  }

  async handle(incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> {
    try {
      const scope = this.app.scope();
      const request = new Request(incoming);

      await request.load(this.maxBodyBytes);

      scope.instance(Request, request);

      const result = await this.handler(request, scope);

      toResponse(result).send(outgoing, request.method);
    } catch(error) {
      this.renderError(error).send(outgoing, incoming.method);
    }
  }

  private renderError(error: unknown): Response {
    if(error instanceof HttpError)
      return Response.json({ message: error.message }, error.status);

    return Response.json({ message: "Internal Server Error" }, 500);
  }
}
