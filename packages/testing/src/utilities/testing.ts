import type { Application } from "@hex-js/foundation";
import { serve } from "@hex-js/http";
import TestClient from "#testing/TestClient";

// Serves an app for a test file on a free port (H8) — booting it, and answering with its router — and gives
// back a TestClient for it. Close it when the file's done: `after(() => client.close())`.
export async function createTestClient(app: Application): Promise<TestClient> {
  return new TestClient(app, await serve(app, { port: 0 }));
}
