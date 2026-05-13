import type { Request } from '#request';
import type { Container } from '#util';

export interface ContainerBinding<TContainer extends Container, TDependency extends Object> {
  concrete: ContainerBindingFactory<TContainer, TDependency>;
  shared: boolean;
}

export type ContainerBindingFactory<TContainer extends Container, TDependency extends Object> = (container: TContainer) => TDependency;

export type HttpMethod = 'acl' | 'bind' | 'checkout' | 'connect' | 'copy' | 'delete' | 'get' | 'head' | 'link' | 'lock' | 'm-search' | 'merge' | 'mkactivity' | 'mkcalendar' | 'mkcol' | 'move' | 'notify' | 'options' | 'patch' | 'post' | 'propfind' | 'proppatch' | 'purge' | 'put' | 'query' | 'rebind' | 'report' | 'search' | 'source' | 'subscribe' | 'trace' | 'unbind' | 'unlink' | 'unlock' | 'unsubscribe';

export type HttpStatusCode = 100 | 101 | 102 | 103 | 200 | 201 | 202 | 203 | 204 | 205 | 206 | 207 | 208 | 226 | 300 | 301 | 302 | 303 | 304 | 305 | 307 | 308 | 400 | 401 | 402 | 403 | 404 | 405 | 406 | 407 | 408 | 409 | 410 | 411 | 412 | 413 | 414 | 415 | 416 | 417 | 418 | 421 | 422 | 423 | 424 | 425 | 426 | 428 | 429 | 431 | 451 | 500 | 501 | 502 | 503 | 504 | 505 | 506 | 507 | 508 | 509 | 510 | 511;

export type RouteAction<TController extends new () => any> = RouteActionCallable<TController> | RouteActionCallback;

export type RouteActionCallable<TController extends new () => any> = [
  controller: TController,
  action: keyof { [K in keyof InstanceType<TController>]: InstanceType<TController>[K] extends RouteActionCallback ? K : never },
];

export type RouteActionCallback = ((request: Request) => any) | ((request: Request) => Promise<any>);

export interface Middleware {
  handle(request: Request, next: () => Response | Promise<Response>, ...args: any[] | never): Response | Promise<Response>;
}

export type MiddlewareCallable<TMiddleware extends Middleware, TAbstract extends new (...args: any[]) => TMiddleware = any> = [
  middleware: TAbstract,
  ...args: Parameters<TMiddleware['handle']> extends [Request, () => Response, ...infer IRest] ? IRest : never,
];

export type MiddlewareAssignable<TMiddleware extends Middleware, TAbstract extends new (...args: any[]) => TMiddleware = any> = string
  | (new (...args: any[]) => TMiddleware)
  | MiddlewareCallable<TMiddleware, TAbstract>;

export * from '#core';
export * from '#provider';
export * from '#request';
export * from '#routing';
export * from '#util';
