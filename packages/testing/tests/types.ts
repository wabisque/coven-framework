// What TypeScript makes of HTTP tests (H8). Checked by `tsc -p packages/testing/tests`, never run.
import { Application } from "@coven-js/foundation";
import type { TestClient } from "@coven-js/testing";
import { createTestClient, TestResponse } from "@coven-js/testing";

const client: TestClient = await createTestClient(new Application());
const response: TestResponse = await client.postJson("/api/forgot-password", { email: "ama@mensah.test" });

export const chained: TestResponse = response.assertNoContent().assertHeaderMissing("content-type");
export const status: number = response.status;
export const errors = response.assertJsonValidationErrors(["email"]).assertJsonValidationErrors({ email: "required" });
export const structure = response.assertJsonStructure({ data: { "*": ["id", { lines: ["amount"] }] } });

// @ts-expect-error A form's fields are text.
await client.post("/form", { count: 1 });
