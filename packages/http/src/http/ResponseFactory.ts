import type { HeaderValue } from "#http";
import Response from "#http/Response";

// What `response()` gives with no arguments (H50), as Laravel's ResponseFactory: the ways to make a response, each as `Response`'s statics (the facade) make it —
// `response().json({ ok: true }, 201)`, `response().download(bytes, "report.pdf")`, `response().file("/srv/photo.png")`, `response().redirect("/login")`.
export default class ResponseFactory {
  // A response of a body, a status and headers.
  make(body: string | Uint8Array | null = "", status = 200, headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response {
    return Response.make(body, status, headers);
  }

  json(value: unknown, status = 200, headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response {
    return Response.json(value, status, headers);
  }

  noContent(headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response {
    return Response.noContent(headers);
  }

  redirect(url: string, status = 302, headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response {
    return Response.redirect(url, status, headers);
  }

  download(content: string | Uint8Array, filename: string, options: { type?: string; inline?: boolean } = {}): Response {
    return Response.download(content, filename, options);
  }

  file(path: string, options: { name?: string; type?: string; inline?: boolean } = {}): Promise<Response> {
    return Response.file(path, options);
  }
}
