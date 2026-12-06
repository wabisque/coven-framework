// The error handler (H5): what's reported and how, and every error rendered as JSON — HTTP errors as
// themselves, validation's 422 in Laravel's shape, an app's own errors as it teaches the handler, and the rest
// as 500s that say nothing unless debug is on.
import { check } from "@coven-js/suite/check";
import { Application } from "@coven-js/foundation";
import { abort, ErrorHandler, HttpError, Response, serve } from "@coven-js/http";
import { ValidationError } from "@coven-js/validation";

class InvoiceLocked extends Error {
  constructor(number) {
    super(`${number} is locked.`);
    this.number = number;
  }
}

class PeriodLocked extends InvoiceLocked {}

class SelfReporting extends Error {
  report() {
    selfReported.push(this.message);
  }

  render(request) {
    return Response.json({ own: this.message, path: request.path }, 409);
  }
}

class Quiet extends Error {}

const logged = [];
const selfReported = [];
const reportedByCallback = [];

const handler = new ErrorHandler({ log: error => logged.push(error) })
  .reportable(InvoiceLocked, error => {
    reportedByCallback.push(error.number);

    return false;
  })
  .renderable(InvoiceLocked, error => error instanceof PeriodLocked ? undefined : Response.json({ locked: error.number }, 423))
  .dontReport(Quiet);

const debugHandler = new ErrorHandler({ debug: true, log: () => {} });

const app = new Application();
app.instance(ErrorHandler, handler);

const routes = {
  "/validation": () => {
    throw new ValidationError({ email: ["The email field is required."], amount: ["The amount must be at least 0.", "The amount must be a number."] });
  },
  "/validation-one": () => {
    throw new ValidationError({ email: ["The email field is required."] });
  },
  "/abort": () => abort(403, "Not yours.", { headers: { "x-reason": "owner" } }),
  "/abort-default": () => abort(404),
  "/locked": () => {
    throw new InvoiceLocked("INV-1");
  },
  "/period": () => {
    throw new PeriodLocked("INV-2");
  },
  "/self": () => {
    throw new SelfReporting("handled myself");
  },
  "/quiet": () => {
    throw new Quiet("hush");
  },
  "/plain": () => {
    throw new TypeError("secret detail");
  },
  "/string": () => {
    throw "a string, thrown";
  },
};

const server = await serve(app, { port: 0, host: "127.0.0.1", handler: request => (routes[request.path] ?? (() => null))() });
const base = `http://127.0.0.1:${server.port}`;
const get = path => fetch(base + path);

const validation = await get("/validation");
const validationBody = await validation.json();
check("a ValidationError: 422, with each field's messages, as Laravel's", validation.status == 422 && JSON.stringify(validationBody.errors) == '{"email":["The email field is required."],"amount":["The amount must be at least 0.","The amount must be a number."]}');
check("…its message the first error's, and how many more", validationBody.message == "The email field is required. (and 2 more errors)" && (await get("/validation-one").then(response => response.json())).message == "The email field is required.");

const aborted = await get("/abort");
check("abort(): its status, message and headers", aborted.status == 403 && (await aborted.json()).message == "Not yours." && aborted.headers.get("x-reason") == "owner");
check("…the status's own text unless given", (await get("/abort-default").then(response => response.json())).message == "Not Found");

const locked = await get("/locked");
check("renderable(): an app's own error rendered as it says", locked.status == 423 && (await locked.json()).locked == "INV-1");
check("…reportable(): reported by its callback, which, giving back false, keeps it out of the log", reportedByCallback.includes("INV-1") && !logged.some(error => error instanceof InvoiceLocked && error.number == "INV-1"));

const period = await get("/period");
check("a subclass is its class's too; a renderer giving back undefined leaves it to the rest: a 500", period.status == 500 && reportedByCallback.includes("INV-2"));

const self = await get("/self");
check("an error with report() and render() of its own reports and renders itself", self.status == 409 && JSON.stringify(await self.json()) == '{"own":"handled myself","path":"/self"}' && selfReported.includes("handled myself") && !logged.some(error => error instanceof SelfReporting));

await get("/quiet");
check("dontReport(): not reported; HttpError and ValidationError never are", !logged.some(error => error instanceof Quiet || error instanceof HttpError || error instanceof ValidationError));

const plain = await get("/plain");
check("anything else: a 500 that says nothing of it, logged", plain.status == 500 && JSON.stringify(await plain.json()) == '{"message":"Internal Server Error"}' && logged.some(error => error instanceof TypeError));

// An error from a package that can't depend on http says its status (a model not found, H10).
class Gone extends Error {
  httpStatus = 410;
}
const said = [new Gone("The invoice was archived."), Object.assign(new Error(""), { httpStatus: 404 }), Object.assign(new Error("odd"), { httpStatus: 200 })];
const rendered = said.map(error => handler.render(error, null));
check("an error with an httpStatus: that status and its message (or the status's own), not reported", rendered[0].status() == 410 && JSON.parse(rendered[0].body).message == "The invoice was archived." && JSON.parse(rendered[1].body).message == "Not Found" && !handler.shouldReport(said[0]));
check("…one that isn't an error status is any other error's: a 500, reported", rendered[2].status() == 500 && handler.shouldReport(said[2]));

// ---------- Debug ----------
app.instance(ErrorHandler, debugHandler);
const debugged = await get("/plain");
const details = await debugged.json();
check("with debug on, a 500 shows the error's message, class and stack", debugged.status == 500 && details.message == "secret detail" && details.error == "TypeError" && Array.isArray(details.trace) && details.trace[0]?.startsWith("at "));
const thrownString = await get("/string").then(response => response.json());
check("…a value thrown that isn't an Error, as itself", thrownString.message == "a string, thrown" && thrownString.error == "string");

// ---------- A failing renderer ----------
const failing = new ErrorHandler({ log: error => logged.push(error) }).renderable(Error, () => {
  throw new Error("the renderer broke");
});
app.instance(ErrorHandler, failing);
const broken = await get("/plain");
check("a renderer that fails: a plain 500, and both errors reported", broken.status == 500 && (await broken.json()).message == "Internal Server Error" && logged.some(error => error.message == "the renderer broke"));

await server.close();

// ---------- The default handler, and the configuration's app.debug (H6) ----------
const quiet = new Application({ config: { app: { debug: false } } });
const debugging = new Application({ config: { app: { debug: true } } });
const [quietServer, debugServer] = await Promise.all([quiet, debugging].map(each => serve(each, { port: 0, host: "127.0.0.1", handler: () => {
  throw new TypeError("configured detail");
} })));
const silence = console.error;
console.error = () => {};
const [quietBody, debugBody] = await Promise.all([quietServer, debugServer].map(each => fetch(`http://127.0.0.1:${each.port}/`).then(response => response.json())));
console.error = silence;
await Promise.all([quietServer.close(), debugServer.close()]);
check("without a handler bound, the default one shows a 500's details when the configuration's app.debug is true", quietBody.message == "Internal Server Error" && debugBody.message == "configured detail" && debugBody.error == "TypeError");

// ---------- The default handler writes to the app's log, when it has one (H27) ----------
const { LogManager, LogServiceProvider } = await import("@coven-js/log");
const logging = new Application({ providers: [LogServiceProvider], config: { app: { env: "testing" }, logging: { default: "array", channels: { array: { driver: "array" } } } } });
const loggingServer = await serve(logging, { port: 0, host: "127.0.0.1", handler: () => {
  throw new TypeError("went wrong");
} });
await fetch(`http://127.0.0.1:${loggingServer.port}/api/invoices?token=secret`, { method: "POST" });
await loggingServer.close();
const [record, ...others] = logging.make(LogManager).channel().records;
check("…an error reported goes to it as an error, with the request's method and path — and never its query, which may hold a token", others.length == 0 && record?.level == "error" && record.message == "went wrong" && record.context.exception instanceof TypeError && record.context.method == "POST" && record.context.path == "/api/invoices" && !JSON.stringify(record.context).includes("secret"), JSON.stringify(record));

// ---------- request.validate() (H7) ----------
const validating = new Application({ config: {} });
const validatingServer = await serve(validating, { port: 0, host: "127.0.0.1", handler: async request => request.validate({ email: "required|email", age: "nullable|integer|min:18" }) });
const post = body => fetch(`http://127.0.0.1:${validatingServer.port}/`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const invalid = await post({ email: "nobody", age: 12 });
const valid = await post({ email: "ama@mensah.test", age: "30" });
await validatingServer.close();
check("request.validate(): a ValidationError answered with 422 and each field's messages", invalid.status == 422 && JSON.stringify(await invalid.json()) == '{"message":"The email field must be a valid email address. (and 1 more error)","errors":{"email":["The email field must be a valid email address."],"age":["The age field must be at least 18."]}}');
check("…or the validated data, typed", JSON.stringify(await valid.json()) == '{"email":"ama@mensah.test","age":30}');
