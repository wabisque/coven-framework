import type { Container } from "@coven-js/container";
import type { Request, Response } from "@coven-js/http";
import { answerOf, errorHandlerOf } from "@coven-js/http/internal/http";
import type { Middleware, MiddlewareClass, MiddlewareEntry, MiddlewareFunction, Next } from "#routing";

// A middleware as a stack runs it (H4): the class or function, and the parameters its name gave.
export interface ResolvedMiddleware {
  readonly target: MiddlewareClass | MiddlewareFunction;
  readonly params: readonly string[];
}

// What names stand for: aliases (`auth`) and groups (`api`), as the router keeps them.
export interface MiddlewareNames {
  readonly aliases: ReadonlyMap<string, MiddlewareClass | MiddlewareFunction>;
  readonly groups: ReadonlyMap<string, readonly MiddlewareEntry[]>;
}

// The middleware entries name, in order: a group's name stands for its entries (groups nest), an alias for
// its class or function with the parameters after its colon (`role:admin,owner`), and a class or function
// for itself. The same middleware with the same parameters runs once, where it first appears. A name that's
// neither is an error that says how to give it.
export function resolveMiddleware(entries: readonly MiddlewareEntry[], names: MiddlewareNames): ResolvedMiddleware[] {
  const resolved: ResolvedMiddleware[] = [];

  const add = (entry: MiddlewareEntry, within: readonly string[]) => {
    if(typeof entry != "string") {
      push({ target: entry, params: [] });
      return;
    }

    const colon = entry.indexOf(":");
    const name = colon == -1 ? entry : entry.slice(0, colon);
    const params = colon == -1 ? [] : entry.slice(colon + 1).split(",");
    const group = names.groups.get(name);

    if(group) {
      if(within.includes(name))
        throw new Error(`The middleware group "${name}" includes itself: ${[...within, name].join(" → ")}.`);

      group.forEach(each => add(each, [...within, name]));
      return;
    }

    const target = names.aliases.get(name);

    if(!target)
      throw new Error(`No middleware is named "${name}": alias it with router.aliasMiddleware(), or make a group of that name with router.middlewareGroup().`);

    push({ target, params });
  };

  const push = (middleware: ResolvedMiddleware) => {
    const key = middleware.params.join(",");

    if(!resolved.some(each => each.target === middleware.target && each.params.join(",") == key))
      resolved.push(middleware);
  };

  entries.forEach(entry => add(entry, []));

  return resolved;
}

// Runs a request through middleware, outermost first, to `core` at the middle, giving back the response the
// outermost gives. Each middleware's answer, and the core's, become a Response (answerOf()), so each sees
// one from next(); an error one throws is the app's ErrorHandler's to report and render there (H5), as
// Laravel's pipeline does, so the middleware around it see its response. A class is made from the request's
// scope if it's bound, otherwise with `new`; one with terminate() is kept in `terminable`, once, to be run when
// the response has gone.
export function runMiddleware(stack: readonly ResolvedMiddleware[], request: Request, scope: Container, terminable: Middleware[], core: (request: Request) => unknown): Promise<Response> {
  const run = async (index: number, current: Request): Promise<Response> => {
    try {
      return await layer(index, current);
    } catch(error) {
      return errorHandlerOf(scope).handle(error, current);
    }
  };

  const layer = async (index: number, current: Request): Promise<Response> => {
    const middleware = stack[index];

    if(!middleware)
      return answerOf(await core(current), current);

    const next: Next = nextRequest => run(index + 1, nextRequest);
    const { target, params } = middleware;

    if(!isMiddlewareClass(target))
      return answerOf(await target(current, next, ...params), current);

    const instance = scope.has(target) ? scope.make(target) : new target();

    if(instance.terminate && !terminable.includes(instance))
      terminable.push(instance);

    return answerOf(await instance.handle(current, next, ...params), current);
  };

  return run(0, request);
}

// Whether a middleware is a class, which has handle() on its prototype, rather than a function.
function isMiddlewareClass(target: MiddlewareClass | MiddlewareFunction): target is MiddlewareClass {
  const prototype: unknown = target.prototype;

  return typeof prototype == "object" && prototype !== null && "handle" in prototype && typeof prototype.handle == "function";
}
