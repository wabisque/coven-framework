// What TypeScript makes of routes (H3): params read from the path, typed, for functions and controllers'
// methods alike, and the controller's method checked. Checked by `tsc -p packages/routing/tests`, never run.
import type { Request, Response } from "@coven-js/http";
import { FormRequest } from "@coven-js/http";
import type { Middleware, Next, RouteParams } from "@coven-js/routing";
import { Route, Router } from "@coven-js/routing";

export const both: RouteParams<"/invoices/{invoice}/lines/{line?}"> = { invoice: "12" };
export const none: RouteParams<"/invoices"> = {};

class InvoiceController {
  index(request: Request) {
    return { path: request.path };
  }

  show(_request: Request, params: { invoice: string }) {
    return { invoice: params.invoice };
  }

  lines(_request: Request, params: RouteParams<"/invoices/{invoice}/lines/{line?}">) {
    return params.line ?? "all";
  }

  total = 12;
}

Route.get("/invoices", [InvoiceController, "index"]).name("invoices.index");
Route.get("/invoices/{invoice}", [InvoiceController, "show"]).whereNumber("invoice");
Route.get("/invoices/{invoice}/lines/{line?}", [InvoiceController, "lines"]);
Route.get("/invoices/{invoice}", (_request, { invoice }) => invoice.toUpperCase());
Route.post("/invoices/{invoice}/lines/{line?}", (_request, params) => params.line?.length ?? 0);
Route.prefix("/api").name("api.").group(router => {
  router.get("/health", () => ({ ok: true }));
});

const router = new Router();
export const url: string = router.url("invoices.show", { invoice: 12 });

// @ts-expect-error A param the path doesn't have.
Route.get("/invoices", (_request, { invoice }) => invoice);
// @ts-expect-error An optional param may be undefined.
Route.get("/invoices/{invoice?}", (_request, { invoice }) => invoice.length);
// @ts-expect-error A method the controller doesn't have.
Route.get("/invoices", [InvoiceController, "destroy"]);
// @ts-expect-error A property that isn't a method.
Route.get("/invoices", [InvoiceController, "total"]);
// @ts-expect-error A method that needs a param the path doesn't give.
Route.get("/invoices", [InvoiceController, "show"]);

// ---------- Form requests (H24) ----------

class LoginRequest extends FormRequest.rules({ email: "required|string|email", password: "required|string", remember: "boolean" }) {
  // Typed inside the class too: the rules are the class it extends.
  throttleKey() {
    const { email } = this.validated();

    return `${email.toLowerCase()}|${this.ip() ?? ""}`;
  }
}

class StoreLineRequest extends FormRequest.rules({ amount: "required|numeric" }) {
  override async authorise() {
    return (await this.user()) !== null;
  }
}

class SessionController {
  static readonly requests = { store: LoginRequest, update: StoreLineRequest, destroy: LoginRequest };

  store(request: LoginRequest) {
    const email: string = request.validated().email;
    const remember: boolean | undefined = request.validated("remember");
    // @ts-expect-error A field the rules don't have.
    request.validated("name");

    return { email, remember, key: request.throttleKey() };
  }

  update(request: StoreLineRequest, params: { invoice: string }) {
    const amount: number = request.validated("amount");

    return { amount, invoice: params.invoice };
  }

  // A method that takes the plain request can be given a form request, which is one.
  destroy(request: Request) {
    return request.path;
  }

  show(request: Request) {
    return request.path;
  }
}

class UnnamedController {
  store(request: LoginRequest) {
    return request.validated("email");
  }
}

class WrongController {
  static readonly requests = { store: StoreLineRequest };

  store(request: LoginRequest) {
    return request.validated("email");
  }
}

Route.post("/login", [SessionController, "store"]);
Route.put("/invoices/{invoice}/lines", [SessionController, "update"]);
Route.post("/logout", [SessionController, "destroy"]);
Route.get("/session", [SessionController, "show"]);
// @ts-expect-error A method that takes a form request its controller doesn't name.
Route.post("/login", [UnnamedController, "store"]);
// @ts-expect-error A method that takes another form request than the one named.
Route.post("/login", [WrongController, "store"]);
// @ts-expect-error A method that needs a param the path doesn't give.
Route.post("/lines", [SessionController, "update"]);

// ---------- Middleware ----------

class Authenticate implements Middleware {
  async handle(request: Request, next: Next, ...guards: string[]) {
    const response: Response = await next(request);

    return guards.length ? response.header("x-guards", guards) : response;
  }

  terminate(_request: Request, response: Response) {
    return response.status();
  }
}

router.aliasMiddleware("auth", Authenticate).middlewareGroup("api", ["auth", Authenticate]);
router.globalMiddleware((request, next) => next(request));
Route.get("/me", () => null).middleware("auth:web", Authenticate).withoutMiddleware("throttle");

class NotMiddleware {
  run() {
    return null;
  }
}

// @ts-expect-error A middleware's class has handle().
router.aliasMiddleware("nope", NotMiddleware);
