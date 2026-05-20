import { readFileSync } from 'node:fs';
import { STATUS_CODES } from 'node:http';
import { generateTrace, toLines } from '@ighx/util';
import type { ErrorRenderable } from '#!';
import { type Application } from '#core';
import { HttpError } from '#error';
import { type Request } from '#request';
import { GenericResponse, JsonResponse, Response, ViewResponse } from '#response';
import { config } from '#util';

export default class ErrorHandler {
  private readonly app: Application;
  private readonly renderables: Map<new (...args: any[]) => Error, ErrorRenderable>;

  constructor(app: Application) {
    this.app = app;

    this.renderables = new Map;
  }

  private static renderAsHtml(error: Error): ViewResponse {
    const status = error instanceof HttpError ? error.status : 500;

    if (config('app.debug')) {
      const trace = generateTrace(error)
        .filter(entry => !entry.file.startsWith('node:'))
        .map(entry => {
          const start = Math.max(entry.line - 7, 1);
          const lines = toLines(readFileSync(new URL(entry.file), { encoding: 'utf8' }))
            .slice(start - 1, entry.line + 7);

          return { ...entry, content: { start, lines } };
        });

      return new ViewResponse('errors.debug', {
        data: { error, trace },
        status,
      });
    }

    const label = STATUS_CODES[status] ?? 'Error';

    return new ViewResponse('errors.general', {
      data: { error, status, label },
      status,
    });
  }

  private static renderAsJson(error: Error): JsonResponse {
    const data: Record<string, any> = { message: error.message };

    if (config('app.debug')) {
      data.exception = error.constructor.name;

      const trace = generateTrace(error).filter(entry => !entry.file.startsWith('node:'));
      const head = trace.shift();

      if (head) {
        data.file = head.file;
        data.line = head.line;
        data.column = head.column;
      }

      if (trace.length) {
        data.trace = trace.map(entry => ({
          function: entry.function,
          file: entry.file,
          line: entry.line,
          column: entry.column,
        }));
      }
    }

    return new JsonResponse(data, { status: error instanceof HttpError ? error.status : 500 });
  }

  handle(error: any, request: Request): Response {
    return this.render(error, request);
  }

  renderable<TAbstract extends new (...args: any[]) => Error = any>(abstract: TAbstract, renderable: ErrorRenderable<InstanceType<typeof abstract>>): void {
    this.renderables.set(abstract, renderable);
  }

  private render(error: any, request: Request): Response {
    const cast = Error.isError(error) ? error : new Error(String(error), { cause: error });

    if ('render' in cast && typeof cast.render == 'function') {
      const response = cast.render(request);

      return response instanceof Response
        ? response
        : new GenericResponse(response, { status: cast instanceof HttpError ? cast.status : 500 });
    }

    const abstract = this.resolve(cast, ...this.renderables.keys());
    const renderable = abstract ? (this.renderables.get(abstract) ?? null) : null;
    const ctor = this.constructor as typeof ErrorHandler;

    if (renderable) {
      const response = renderable(cast, request);

      if (response)
        return response;
    }

    return request.isAjax ? ctor.renderAsJson(cast) : ctor.renderAsHtml(error);
  }

  private resolve(error: Error, ...abstracts: (new (...args: any[]) => Error)[]): (new (...args: any[]) => Error) | null {
    let result: (new (...args: any[]) => Error) | null = null;

    for (const abstract of abstracts) {
      if ((!result || result.prototype.isPrototypeOf(abstract.prototype)) && error instanceof abstract)
        result = abstract;
    }

    return result;
  }
}
