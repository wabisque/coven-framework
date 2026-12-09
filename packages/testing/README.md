# @coven-js/testing

HTTP tests for Coven apps, as Laravel's, on Node's test runner: `createTestClient(app)` serves the app on a
free port, `client.postJson(…)` and the rest make requests, and the response's assertions check them. `useDatabase(app)` runs each test in a transaction rolled back after it, which the app's queries join. The
client keeps cookies as a browser does, sending XSRF-TOKEN back as X-XSRF-TOKEN. `client.postMultipart(path, { avatar: UploadedFile.fakeImage("me.png", 200, 200), title: "Mine" })` sends a form with files as a browser does (`UploadedFile.fake(name, contents)` makes one). An app installs it as a dev dependency; see [`@coven-js/coven`](../coven/README.md#tests).
