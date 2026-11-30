import { STATUS_CODES } from "node:http";
import { ValidationError } from "@coven-js/validation";
import type { ErrorClass, ErrorHandlerOptions, ErrorRenderer, ErrorReporter } from "#http";
import HttpError from "#http/HttpError";
import type Request from "#http/Request";
import Response from "#http/Response";
import { httpStatusOf, toResponse } from "#internal/http";

// What every error is reported and rendered by (H5), as Laravel's error handler: an app binds one
// (`app.singleton(ErrorHandler, () => new ErrorHandler({ debug }))`) and teaches it its own errors
// with reportable() and renderable(); otherwise a default one serves. The kernel uses it for what reaches it,
// and the router inside its middleware stack, so middleware around an error see its response.
//
// Reporting: an error of a class dontReport() lists (HttpError and ValidationError always), or one that says
// its status (`httpStatus`, as a model not found does), isn't reported; one with a report() method of its own reports itself; otherwise each reportable() callback for its
// class runs, in order, until one gives back false, and then it's logged — to the app's log (H27) if it has one, with
// the request's method, path and id; otherwise written to the console, unless `log` says otherwise.
//
// Rendering, always as JSON: the first renderable() callback for its class, or its own render(request), that
// gives back something; otherwise an HttpError is its status, `{ message }` and headers, an error with an
// `httpStatus` that status and `{ message }`, a ValidationError 422 with `{ message, errors }`, and anything
// else a 500 — `{ message: "Internal Server
// Error" }`, or, with `debug` on, its message, class and stack.
export default class ErrorHandler {
  private readonly debug: boolean;
  private readonly log: (error: unknown, context: Readonly<Record<string, unknown>>) => void;
  private readonly reporters: { type: ErrorClass<unknown>; reporter: (error: unknown) => unknown }[] = [];
  private readonly renderers: { type: ErrorClass<unknown>; renderer: (error: unknown, request: Request) => unknown }[] = [];
  private readonly quiet: ErrorClass<unknown>[] = [HttpError, ValidationError];

  constructor(options: ErrorHandlerOptions = {}) {
    this.debug = options.debug ?? false;
    this.log = options.log ?? ((error) => console.error(error));
  }

  // Runs `reporter` for errors of that class (subclasses too) when they're reported; giving back false stops
  // the rest, logging included.
  reportable<TError>(type: ErrorClass<TError>, reporter: ErrorReporter<TError>) {
    this.reporters.push({ type, reporter: error => error instanceof type ? reporter(error) : undefined });

    return this;
  }

  // Renders errors of that class with `renderer`: what it gives back becomes the response; undefined leaves
  // it to the next.
  renderable<TError>(type: ErrorClass<TError>, renderer: ErrorRenderer<TError>) {
    this.renderers.push({ type, renderer: (error, request) => error instanceof type ? renderer(error, request) : undefined });

    return this;
  }

  // Errors of these classes aren't reported.
  dontReport(...types: ErrorClass<unknown>[]) {
    this.quiet.push(...types);

    return this;
  }

  shouldReport(error: unknown) {
    return httpStatusOf(error) === null && !this.quiet.some(type => error instanceof type);
  }

  // Reports an error (see above). A reporter that fails is logged too, rather than lost. `context` is logged with it.
  report(error: unknown, context: Readonly<Record<string, unknown>> = {}) {
    if(!this.shouldReport(error))
      return;

    try {
      const own: unknown = typeof error == "object" && error !== null ? Reflect.get(error, "report") : undefined;

      if(typeof own == "function") {
        Reflect.apply(own, error, []);
        return;
      }

      for(const { type, reporter } of this.reporters)
        if(error instanceof type && reporter(error) === false)
          return;
    } catch(failure) {
      this.log(failure, context);
    }

    this.log(error, context);
  }

  // The response for an error (see above). `request` is null when the error came before there was one; then
  // only the built-in rendering applies.
  render(error: unknown, request: Request | null): Response {
    if(request) {
      for(const { type, renderer } of this.renderers) {
        if(!(error instanceof type))
          continue;

        const rendered = renderer(error, request);

        if(rendered !== undefined)
          return toResponse(rendered);
      }

      const own: unknown = typeof error == "object" && error !== null ? Reflect.get(error, "render") : undefined;

      if(typeof own == "function") {
        const rendered: unknown = Reflect.apply(own, error, [request]);

        if(rendered !== undefined)
          return toResponse(rendered);
      }
    }

    if(error instanceof HttpError) {
      const response = Response.json({ message: error.message }, error.status);

      for(const [name, value] of Object.entries(error.headers))
        response.header(name, value);

      return response;
    }

    if(error instanceof ValidationError)
      return Response.json({ message: error.message, errors: error.errors }, error.status);

    const status = httpStatusOf(error);

    if(status !== null)
      return Response.json({ message: error instanceof Error && error.message ? error.message : STATUS_CODES[status] ?? "Error" }, status);

    if(!this.debug)
      return Response.json({ message: "Internal Server Error" }, 500);

    return Response.json({
      message: error instanceof Error ? error.message : String(error),
      error: error instanceof Error ? error.constructor.name : typeof error,
      trace: error instanceof Error ? error.stack?.split("\n").slice(1).map(line => line.trim()) ?? [] : [],
    }, 500);
  }

  // Reports an error, then renders it; if rendering fails, that's reported too, and the answer is a plain 500.
  handle(error: unknown, request: Request | null): Response {
    const context = request ? { method: request.method, path: request.path, request: request.id } : {};

    this.report(error, context);

    try {
      return this.render(error, request);
    } catch(failure) {
      this.report(failure, context);

      return Response.json({ message: "Internal Server Error" }, 500);
    }
  }
}
