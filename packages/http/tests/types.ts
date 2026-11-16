// What TypeScript makes of the HTTP API (H2): input stays unknown; typed getters and handlers are usable.
import { Container } from "@hex-js/container";
import { Application } from "@hex-js/foundation";
import { Request, Response, type RequestHandler, serve } from "@hex-js/http";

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
export const serving = serve(app, { handler, port: 0 });

// @ts-expect-error Request input is unknown until it is validated.
export const notAString: string = request.input("amount");
// @ts-expect-error Integer getters take a field name.
request.integer(5);
