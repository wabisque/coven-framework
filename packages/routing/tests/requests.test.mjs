// Form requests (H24): named for a controller's method in its `requests`, made from the request the route
// matched, authorised and validated before the method runs and given to it in the request's place — its
// validated() what the rules let through, its route params and input the request's; a 403 when authorise() says
// no, before its input's looked at; a 422 with its messages and attributes when the input fails; the input tidied
// by prepareForValidation(), passedValidation() run after; validated() read too soon, said.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { FormRequest, HttpError, Request } = await import("@coven-js/http");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { createTestClient } = await import("@coven-js/testing");

const silence = console.error;
console.error = () => {};

const passed = [];

class LoginRequest extends FormRequest.rules({ email: "required|string|email", password: "required|string|min:8" }) {
  messages() {
    return { "password.min": "Your password is longer than that." };
  }

  attributes() {
    return { email: "email address" };
  }

  prepareForValidation() {
    this.merge({ email: this.string("email").trim().toLowerCase() });
  }

  passedValidation() {
    passed.push(this.validated("email"));
  }
}

class UpdateLineRequest extends FormRequest.rules({ amount: "required|numeric" }) {
  authorise() {
    return this.route("invoice") != "7";
  }
}

class LockedRequest extends UpdateLineRequest {
  authorise() {
    return false;
  }

  failedAuthorisation() {
    throw new HttpError(423, "This invoice is locked.");
  }
}

class SessionController {
  static requests = { store: LoginRequest, update: UpdateLineRequest };

  store(request) {
    return { email: request.validated("email"), validated: request.validated(), input: request.input("email"), form: request instanceof LoginRequest, path: request.path, safe: { only: request.safe().only("email"), except: request.safe().except("password"), merged: request.safe().merge({ role: "teacher", email: "x" }).all(), has: [request.safe().has("email"), request.safe().has("admin")], all: request.safe().all() } };
  }

  update(request, { invoice }) {
    return { invoice, route: request.route("invoice"), amount: request.validated("amount") };
  }

  plain(request) {
    return { form: request instanceof FormRequest };
  }
}

const app = new Application({ providers: [RoutingServiceProvider] });

class LockedController extends SessionController {
  static requests = { update: LockedRequest };
}

class MisnamedController {
  static requests = { store: SessionController };

  store() {}
}

Route.post("/login", [SessionController, "store"]);
Route.put("/invoices/{invoice}/lines", [SessionController, "update"]);
Route.put("/locked/{invoice}", [LockedController, "update"]);
Route.post("/plain", [SessionController, "plain"]);

let misnamed = null;
try {
  Route.post("/misnamed", [MisnamedController, "store"]);
} catch(error) {
  misnamed = error.message;
}

const client = await createTestClient(app);

try {
  const signedIn = await client.postJson("/login?remember=1", { email: "  Ama@Mensah.TEST ", password: "password", admin: true });
  check("the form request given to the method in the request's place, its input the request's", signedIn.status == 200 && signedIn.json("form") === true && signedIn.json("path") == "/login", signedIn.body);
  check("…validated(): only what the rules name, as prepareForValidation() tidied it", JSON.stringify(signedIn.json("validated")) == '{"email":"ama@mensah.test","password":"password"}' && signedIn.json("input") == "ama@mensah.test", signedIn.body);
  check("…safe() (H50): only(), except(), merge() — a new one, the validated input unchanged — and has(), of what validated() holds and no more", JSON.stringify(signedIn.json("safe")) == '{"only":{"email":"ama@mensah.test"},"except":{"email":"ama@mensah.test"},"merged":{"email":"x","password":"password","role":"teacher"},"has":[true,false],"all":{"email":"ama@mensah.test","password":"password"}}', JSON.stringify(signedIn.json("safe")));
  check("…passedValidation() run once it passed", passed.join() == "ama@mensah.test");

  const failed = await client.postJson("/login", { email: "ama", password: "short" });
  check("input that fails: 422, with the request's messages and attributes, the method not run", failed.status == 422 && failed.json("errors.email.0") == "The email address field must be a valid email address." && failed.json("errors.password.0") == "Your password is longer than that." && passed.length == 1, failed.body);

  const line = await client.putJson("/invoices/12/lines", { amount: "40.5" });
  check("the route's params: the method's, and the form request's route()", line.status == 200 && line.json("invoice") == "12" && line.json("route") == "12" && line.json("amount") == 40.5, line.body);

  const refused = await client.putJson("/invoices/7/lines", { amount: "not a number" });
  check("authorise() false: 403, This action is unauthorised., before the input's looked at", refused.status == 403 && refused.json("message") == "This action is unauthorised." && refused.json("errors") === undefined, refused.body);

  const locked = await client.putJson("/locked/1", { amount: 1 });
  check("…failedAuthorisation() of the request's own", locked.status == 423 && locked.json("message") == "This invoice is locked.", locked.body);

  check("a method its controller names none for: given the request as it came", (await client.postJson("/plain")).json("form") === false);
} finally {
  await client.close();
}

let early = null;
try {
  new LoginRequest(new Request({ method: "POST", url: "/login", headers: {}, socket: {} })).validated();
} catch(error) {
  early = error.message;
}
check("validated() before validation: said", early == "LoginRequest hasn't been validated yet: name it in its controller's `requests`, for the method it's given to, and the router validates it.", early);
check("a controller's `requests` naming what isn't a form request: said as the route's added", misnamed == "MisnamedController.requests.store must be a form request's class, as LoginRequest.", misnamed);

console.error = silence;
