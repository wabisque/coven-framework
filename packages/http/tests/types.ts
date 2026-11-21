// What TypeScript makes of the HTTP API (H2): input stays unknown; typed getters and handlers are usable.
import { Container } from "@hex-js/container";
import { Application } from "@hex-js/foundation";
import type { HttpServer, RequestHandler } from "@hex-js/http";
import { HttpException, Request, Response, serve } from "@hex-js/http";

declare const request: Request;
declare const app: Application;

export const input: unknown = request.input("amount");
export const values: Record<string, unknown> = request.input();
export const query: string | string[] | undefined = request.query("tag");
export const name: string = request.string("name");
export const count: number = request.integer("count");
export const enabled: boolean = request.boolean("enabled");
export const parameter: string | undefined = request.route("invoice");
export const headers: string | string[] | undefined = request.header("set-cookie");
export const handler: RequestHandler = async (current, scope) => {
  const scoped: Container = scope;

  return Response.json({
    amount: current.input("amount"),
    found: current.has("amount"),
    container: scoped instanceof Container
  });
};
export const serving: Promise<HttpServer> = serve(app, { handler, port: 0 });
export const missing: HttpException = new HttpException(404);
export const status: number = missing.status;

// @ts-expect-error Request input is unknown until it is validated.
export const notAString: string = request.input("amount");
// @ts-expect-error Integer getters take a field name.
request.integer(5);
// @ts-expect-error Setting route parameters is the router's, not a request's.
request.setRouteParameters({ invoice: "1" });
