import { Pipeline, type PipelinePipe, type PipelinePipeExecutableAction, type PipelinePipeExecutableEntity } from '@ighx/util';
import type { HttpMethod, MiddlewareAction } from '#!';
import { type Application } from '#core';
import { ErrorHandler, NotFoundHttpError } from '#error';
import { Middleware, MiddlewareHandler } from '#middleware';
import { type Request } from '#request';
import { GenericResponse, Response } from '#response';
import { type Route } from '#routing';

export default class RouteMatch {
  readonly params: Record<string, string>;

  private pipeline?: Pipeline;
  private readonly route: Route | null;

  get methods(): '*' | HttpMethod[] {
    return this.route?.methods ?? '*';
  }

  get name(): string | null {
    return this.route?.name ?? null;
  }

  get signature(): string {
    return this.route?.signature ?? '*';
  }

  constructor(route: Route | null = null, params: Record<string, string> = {}) {
    this.route = route;
    this.params = params;
  }

  async execute(request: Request): Promise<Response> {
    this.pipeline ??= new Pipeline(request, async (request) => {
      try {
        if (!this.route)
          throw new NotFoundHttpError(`Route "${request.method} ${request.path}" not found.`);

        const response = await (Array.isArray(this.route.action)
          ? request.app.make(this.route.action[0])[this.route.action[1]](request)
          : this.route.action(request));

        return response instanceof Response ? response : new GenericResponse(response);
      } catch (error: any) {
        return request.app.make(ErrorHandler).handle(error, request);
      }
    }, this.fetchMiddlewarePipes(request.app));

    return await this.pipeline.run();
  }

  private fetchMiddlewarePipes(app: Application): PipelinePipe<Request, Response>[] {
    const middlewareHandler = app.make(MiddlewareHandler);
    const usables = [...middlewareHandler.middleware];
    const pipes = [] as PipelinePipe<Request, Response>[];

    if (this.route) {
      for (const assignable of this.route.middleware) {
        if (typeof assignable == 'string')
          usables.push(...middlewareHandler.resolve(assignable));
        else
          usables.push(assignable);
      }
    }

    for (const usable of usables) {
      let middleware: typeof Middleware | MiddlewareAction;
      let args;

      if (Array.isArray(usable)) {
        const [head, ...trail] = usable;

        middleware = head;
        args = trail;
      } else
        middleware = usable;

      if (Middleware.prototype.isPrototypeOf(middleware.prototype)) {
        const instance = app.make(middleware as new (...args: any[]) => Middleware);

        pipes.push(args ? [instance, ...args] as PipelinePipeExecutableEntity<Request, Response> : instance);
      } else
        pipes.push(args ? [middleware, ...args] as PipelinePipeExecutableAction<Request, Response> : middleware as MiddlewareAction);
    }

    return pipes;
  }
}
