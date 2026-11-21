# @hex-js/testing

HTTP tests for Hex apps, as Laravel's, on Node's test runner: `createTestClient(app)` serves the app on a
free port, `client.postJson(…)` and the rest make requests, and the response's assertions check them. An app
installs it as a dev dependency; see [`@hex-js/hex`](../hex/README.md#tests).
