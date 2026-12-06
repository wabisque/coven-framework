export { default as TestClient } from "#testing/TestClient";
export { default as TestResponse } from "#testing/TestResponse";

// What a test request can say besides its method, path and data: headers of its own.
export interface TestRequestOptions {
  headers?: Readonly<Record<string, string>>;
}

// What assertJsonStructure() checks: keys that must be there (a list), objects under keys (nested), and `*`
// for every item of an array or value of an object.
export type JsonStructure = readonly (string | { readonly [key: string]: JsonStructure })[] | { readonly [key: string]: JsonStructure };
