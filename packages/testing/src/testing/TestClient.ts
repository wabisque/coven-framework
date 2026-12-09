import type { Application } from "@coven-js/foundation";
import type { HttpServer } from "@coven-js/http";
import { UploadedFile } from "@coven-js/http";
import type { MultipartValue, TestRequestOptions } from "#testing";
import TestResponse from "#testing/TestResponse";
import { parseSetCookie } from "#internal/testing";

// Makes requests of an app served for a test file (H8), as Laravel's HTTP tests do: `get()`, `post()` and the
// rest send what a browser's form would; `getJson()`, `postJson()` and the rest send JSON and ask for it. Each
// gives back a TestResponse to assert on. Made by createTestClient(), which serves the app on a free port;
// close() stops it.
//
// As a browser does, it keeps the cookies responses set and sends them back with each request after — a
// session's, so one request signs in and the next is signed in — and, as axios does, it copies the XSRF-TOKEN
// cookie into an X-XSRF-TOKEN header, which ValidateCsrfToken checks (H17).
export default class TestClient {
  readonly app: Application;
  readonly port: number;
  private readonly server: HttpServer;
  private headers: Record<string, string> = {};
  private readonly jar = new Map<string, string>();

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

  // A cookie every request after sends, as Laravel's withCookie(), until a response changes or removes it.
  withCookie(name: string, value: string) {
    this.jar.set(name, value);

    return this;
  }

  withCookies(cookies: Readonly<Record<string, string>>) {
    for(const [name, value] of Object.entries(cookies))
      this.jar.set(name, value);

    return this;
  }

  // Forgets every cookie kept, as a browser's cleared cookies.
  withoutCookies() {
    this.jar.clear();

    return this;
  }

  // The cookies it keeps, and sends.
  cookies(): Readonly<Record<string, string>> {
    return Object.fromEntries(this.jar);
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

  // A form with files, as a browser sends one (`multipart/form-data`, H67): text fields and `UploadedFile.fake(...)` files — a list of either for a field that repeats —
  // `client.postMultipart("/avatar", { avatar: UploadedFile.fakeImage("me.png", 200, 200) })`.
  postMultipart(path: string, data: Readonly<Record<string, MultipartValue>>, options: TestRequestOptions = {}) {
    return this.multipart("POST", path, data, options);
  }

  async multipart(method: string, path: string, data: Readonly<Record<string, MultipartValue>>, options: TestRequestOptions = {}) {
    const form = new FormData();

    for(const [key, value] of Object.entries(data)) {
      for(const item of Array.isArray(value) ? value : [value]) {
        if(item instanceof UploadedFile)
          form.append(key, new Blob([new Uint8Array(await item.bytes())], { type: item.clientType }), item.name);
        else
          form.append(key, String(item));
      }
    }

    return this.call(method, path, form, options);
  }

  // A request with JSON, asking for JSON back.
  json(method: string, path: string, data?: unknown, options: TestRequestOptions = {}) {
    const headers = { accept: "application/json", ...options.headers };

    return data === undefined
      ? this.call(method, path, null, { headers })
      : this.call(method, path, JSON.stringify(data), { headers: { "content-type": "application/json", ...headers } });
  }

  // A request as it's given: its method, path (with its query), body and headers.
  async call(method: string, path: string, body: string | URLSearchParams | FormData | null, options: TestRequestOptions = {}): Promise<TestResponse> {
    const xsrf = this.jar.get("XSRF-TOKEN");
    const cookie = [...this.jar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; ");
    const response = await fetch(new URL(path, `http://127.0.0.1:${this.port}`), {
      method,
      headers: {
        ...(cookie ? { cookie } : {}),
        ...(xsrf === undefined ? {} : { "x-xsrf-token": xsrf }),
        ...this.headers,
        ...options.headers,
      },
      body,
      redirect: "manual",
    });

    for(const header of response.headers.getSetCookie()) {
      const set = parseSetCookie(header);

      if(set?.expired)
        this.jar.delete(set.name);
      else if(set)
        this.jar.set(set.name, set.value);
    }

    // Read as bytes once: `body` is their text, and `bytes()` the bytes themselves, for a file that isn't text (a PDF, a workbook).
    const bytes = Buffer.from(await response.arrayBuffer());

    return new TestResponse(response.status, response.headers, bytes.toString("utf8"), bytes);
  }

  // Stops serving the app.
  close() {
    return this.server.close();
  }
}
