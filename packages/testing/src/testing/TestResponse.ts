import { AssertionError } from "node:assert";
import { inspect, isDeepStrictEqual } from "node:util";
import type { JsonStructure } from "#testing";
import type { SetCookie } from "#internal/testing";
import { containsJson, isFieldList, jsonAt, missingStructure, parseSetCookie } from "#internal/testing";

// A test request's response (H8), as Laravel's TestResponse: its status, headers and body, and assertions
// that each give it back, to chain — `response.assertStatus(422).assertJsonValidationErrors(["email"])`. A
// failed assertion is node:assert's AssertionError, saying what was expected and showing the response.
export default class TestResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: string;
  private readonly raw: Buffer;

  constructor(status: number, headers: Headers, body: string, bytes?: Buffer) {
    this.status = status;
    this.headers = headers;
    this.body = body;
    this.raw = bytes ?? Buffer.from(body, "utf8");
  }

  // The body's own bytes: a download (a PDF, a workbook) read back whole, which `body`, as text, can't be.
  bytes(): Buffer {
    return this.raw;
  }

  // The body as JSON, or what a dot path reaches in it (`json("errors.email.0")`); text that isn't JSON fails.
  json(path?: string): unknown {
    let data: unknown;

    try {
      data = JSON.parse(this.body);
    } catch {
      this.fail("Expected the response to be JSON.");
    }

    return path === undefined ? data : jsonAt(data, path).value;
  }

  text(): string {
    return this.body;
  }

  // ---------- The status ----------

  assertStatus(status: number) {
    return this.check(this.status == status, `Expected status ${status}, got ${this.status}.`);
  }

  assertSuccessful() {
    return this.check(this.status >= 200 && this.status < 300, `Expected a successful status (2xx), got ${this.status}.`);
  }

  assertOk() {
    return this.assertStatus(200);
  }

  assertCreated() {
    return this.assertStatus(201);
  }

  assertAccepted() {
    return this.assertStatus(202);
  }

  // 204, and nothing in the body.
  assertNoContent() {
    return this.assertStatus(204).check(this.body === "", "Expected no content, got a body.");
  }

  assertBadRequest() {
    return this.assertStatus(400);
  }

  assertUnauthorised() {
    return this.assertStatus(401);
  }

  assertForbidden() {
    return this.assertStatus(403);
  }

  assertNotFound() {
    return this.assertStatus(404);
  }

  assertMethodNotAllowed() {
    return this.assertStatus(405);
  }

  assertConflict() {
    return this.assertStatus(409);
  }

  assertUnprocessable() {
    return this.assertStatus(422);
  }

  assertServerError() {
    return this.check(this.status >= 500 && this.status < 600, `Expected a server error (5xx), got ${this.status}.`);
  }

  // ---------- Headers ----------

  // A header there, and, given a value, with it.
  assertHeader(name: string, value?: string) {
    const actual = this.headers.get(name);

    this.check(actual !== null, `Expected the header "${name}".`);

    return value === undefined ? this : this.check(actual == value, `Expected the header "${name}" to be "${value}", got "${actual}".`);
  }

  assertHeaderMissing(name: string) {
    return this.check(!this.headers.has(name), `Expected no header "${name}", got "${this.headers.get(name)}".`);
  }

  // ---------- Cookies ----------

  // A cookie the response sets, decoded: undefined when it sets none of the name, "" when it removes it.
  cookie(name: string): string | undefined {
    return this.setCookie(name)?.value;
  }

  // A cookie set, not removed, and, given a value, with it.
  assertCookie(name: string, value?: string) {
    const cookie = this.setCookie(name);

    this.check(cookie !== undefined && !cookie.expired, `Expected the cookie "${name}" to be set.`);

    return value === undefined ? this : this.check(cookie?.value == value, `Expected the cookie "${name}" to be "${value}", got "${cookie?.value}".`);
  }

  // A cookie the response tells the browser to remove.
  assertCookieExpired(name: string) {
    return this.check(this.setCookie(name)?.expired === true, `Expected the cookie "${name}" to be removed.`);
  }

  // A cookie the response doesn't set.
  assertCookieMissing(name: string) {
    return this.check(this.setCookie(name) === undefined, `Expected no cookie "${name}" to be set.`);
  }

  private setCookie(name: string): SetCookie | undefined {
    return this.headers.getSetCookie().map(parseSetCookie).findLast(cookie => cookie?.name == name) ?? undefined;
  }

  // A redirect (3xx), and, given one, to that location.
  assertRedirect(location?: string) {
    this.check(this.status >= 300 && this.status < 400, `Expected a redirect (3xx), got ${this.status}.`);

    return location === undefined ? this : this.assertHeader("location", location);
  }

  // ---------- The body ----------

  assertSee(text: string) {
    return this.check(this.body.includes(text), `Expected the response to contain "${text}".`);
  }

  assertDontSee(text: string) {
    return this.check(!this.body.includes(text), `Expected the response not to contain "${text}".`);
  }

  // The JSON holds what's expected, as Laravel's assertJson(): its keys with what they hold, others allowed.
  assertJson(expected: unknown) {
    return this.check(containsJson(this.json(), expected), `Expected the JSON to contain ${inspect(expected, { depth: 6 })}.`);
  }

  // The JSON is exactly what's expected.
  assertExactJson(expected: unknown) {
    return this.check(isDeepStrictEqual(this.json(), expected), `Expected the JSON to be exactly ${inspect(expected, { depth: 6 })}.`);
  }

  // What a dot path reaches is `expected` (compared deeply), or passes it, a function.
  assertJsonPath(path: string, expected: unknown) {
    const { present, value } = jsonAt(this.json(), path);
    const passes = typeof expected == "function" ? Boolean(expected(value)) : isDeepStrictEqual(value, expected);

    return this.check(present && passes, present
      ? `Expected the JSON at "${path}" to ${typeof expected == "function" ? "pass the check" : `be ${inspect(expected)}`}, got ${inspect(value)}.`
      : `Expected the JSON to have "${path}".`);
  }

  assertJsonMissingPath(path: string) {
    return this.check(!jsonAt(this.json(), path).present, `Expected the JSON not to have "${path}".`);
  }

  // An array (or object) of `count` items, at the top or a dot path.
  assertJsonCount(count: number, path = "") {
    const value = jsonAt(this.json(), path).value;
    const size = Array.isArray(value) ? value.length : typeof value == "object" && value !== null ? Object.keys(value).length : null;

    return this.check(size == count, `Expected ${count} items${path ? ` at "${path}"` : ""}, got ${size ?? "no array"}.`);
  }

  // The JSON has the keys asked for: `["id", "name"]`, `{ data: { "*": ["id"] } }`.
  assertJsonStructure(structure: JsonStructure) {
    const missing = missingStructure(this.json(), structure);

    return this.check(missing === null, `Expected the JSON to have "${missing}".`);
  }

  // A validation error (422's `errors`, H7) for each field — and, given messages (`{ email: "required" }`),
  // one containing it.
  assertJsonValidationErrors(errors: readonly string[] | Readonly<Record<string, string>>) {
    const expected: [string, string | null][] = isFieldList(errors) ? errors.map(field => [field, null]) : Object.entries(errors);

    for(const [field, text] of expected) {
      const messages = this.json(`errors.${field}`);

      this.check(Array.isArray(messages) && messages.length > 0, `Expected a validation error for "${field}".`);

      if(text !== null && Array.isArray(messages))
        this.check(messages.some(message => String(message).includes(text)), `Expected a validation error for "${field}" containing "${text}", got ${inspect(messages)}.`);
    }

    return this;
  }

  // No validation errors at all, or none for these fields.
  assertJsonMissingValidationErrors(fields?: readonly string[]) {
    const errors = this.json("errors");

    if(fields === undefined)
      return this.check(errors === undefined, `Expected no validation errors, got ${inspect(errors)}.`);

    for(const field of fields)
      this.check(this.json(`errors.${field}`) === undefined, `Expected no validation error for "${field}".`);

    return this;
  }

  private check(condition: boolean, message: string) {
    if(!condition)
      this.fail(message);

    return this;
  }

  private fail(message: string): never {
    throw new AssertionError({ message: `${message}\n\nThe response: ${this.status}\n${this.body.slice(0, 2000)}` });
  }
}
