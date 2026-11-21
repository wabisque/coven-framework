import type { Application } from "@hex-js/foundation";
import type { HttpServer } from "@hex-js/http";
import type { TestRequestOptions } from "#testing";
import TestResponse from "#testing/TestResponse";

// Makes requests of an app served for a test file (H8), as Laravel's HTTP tests do: `get()`, `post()` and the
// rest send what a browser's form would; `getJson()`, `postJson()` and the rest send JSON and ask for it. Each
// gives back a TestResponse to assert on. Made by createTestClient(), which serves the app on a free port;
// close() stops it.
export default class TestClient {
  readonly app: Application;
  readonly port: number;
  private readonly server: HttpServer;
  private headers: Record<string, string> = {};

  constructor(app: Application, server: HttpServer) {
    this.app = app;
    this.server = server;
    this.port = server.port;
  }

  // Headers every request after sends, as Laravel's withHeaders(): `client.withHeaders({ authorization })`.
  withHeaders(headers: Readonly<Record<string, string>>) {
    this.headers = { ...this.headers, ...headers };

    return this;
  }

  get(path: string, options: TestRequestOptions = {}) {
    return this.call("GET", path, null, options);
  }

  head(path: string, options: TestRequestOptions = {}) {
    return this.call("HEAD", path, null, options);
  }

  post(path: string, data: Readonly<Record<string, string>> = {}, options: TestRequestOptions = {}) {
    return this.call("POST", path, new URLSearchParams(data), options);
  }

  put(path: string, data: Readonly<Record<string, string>> = {}, options: TestRequestOptions = {}) {
    return this.call("PUT", path, new URLSearchParams(data), options);
  }

  patch(path: string, data: Readonly<Record<string, string>> = {}, options: TestRequestOptions = {}) {
    return this.call("PATCH", path, new URLSearchParams(data), options);
  }

  delete(path: string, data: Readonly<Record<string, string>> = {}, options: TestRequestOptions = {}) {
    return this.call("DELETE", path, new URLSearchParams(data), options);
  }

  getJson(path: string, options: TestRequestOptions = {}) {
    return this.json("GET", path, undefined, options);
  }

  postJson(path: string, data?: unknown, options: TestRequestOptions = {}) {
    return this.json("POST", path, data, options);
  }

  putJson(path: string, data?: unknown, options: TestRequestOptions = {}) {
    return this.json("PUT", path, data, options);
  }

  patchJson(path: string, data?: unknown, options: TestRequestOptions = {}) {
    return this.json("PATCH", path, data, options);
  }

  deleteJson(path: string, data?: unknown, options: TestRequestOptions = {}) {
    return this.json("DELETE", path, data, options);
  }

  // A request with JSON, asking for JSON back.
  json(method: string, path: string, data?: unknown, options: TestRequestOptions = {}) {
    const headers = { accept: "application/json", ...options.headers };

    return data === undefined
      ? this.call(method, path, null, { headers })
      : this.call(method, path, JSON.stringify(data), { headers: { "content-type": "application/json", ...headers } });
  }

  // A request as it's given: its method, path (with its query), body and headers.
  async call(method: string, path: string, body: string | URLSearchParams | null, options: TestRequestOptions = {}): Promise<TestResponse> {
    const response = await fetch(new URL(path, `http://127.0.0.1:${this.port}`), {
      method,
      headers: { ...this.headers, ...options.headers },
      body,
      redirect: "manual",
    });

    return new TestResponse(response.status, response.headers, await response.text());
  }

  // Stops serving the app.
  close() {
    return this.server.close();
  }
}
