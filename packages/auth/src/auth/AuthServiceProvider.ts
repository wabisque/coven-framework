import { Config } from "@coven-js/config";
import { registerCommands } from "@coven-js/console";
import { DatabaseManager } from "@coven-js/database";
import { ServiceProvider } from "@coven-js/foundation";
import { Request, USER_RESOLVER } from "@coven-js/http";
import { Router } from "@coven-js/routing";
import { SessionManager } from "@coven-js/session";
import MakeTokenTableCommand from "#commands/MakeTokenTableCommand";
import Authenticate from "#auth/Authenticate";
import AuthManager from "#auth/AuthManager";
import AuthorisationGate from "#auth/AuthorisationGate";
import Authorise from "#auth/Authorise";
import CheckAbilities from "#auth/CheckAbilities";
import CheckForAnyAbility from "#auth/CheckForAnyAbility";
import EnsureEmailIsVerified from "#auth/EnsureEmailIsVerified";
import EnsureGuest from "#auth/EnsureGuest";
import { authConfigOf, setAuthApplication } from "#internal/auth";

// An app's authentication (H20): an AuthManager for each request (a scoped binding), from `config("auth")`;
// request.user() answered by its default guard; the middleware, aliased on the router — `auth`, `guest`,
// `verified`, `can` (H71), and for personal access tokens (H66) `abilities` and `ability`, and `make:token-table`; the sessions table's `user_id` read from the default guard's key in each session; the app's Gate,
// one for it, its policies registered with Gate.policies() (H25); and the Password and Gate facades pointed at
// the app.
export default class AuthServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;
    let config: ReturnType<typeof authConfigOf> | null = null;
    const configured = () => config ??= authConfigOf(app.make(Config).get("auth"));

    app.scoped(AuthManager, (scope) => new AuthManager(configured(), scope.make(Request), name => scope.make(DatabaseManager).connection(name ?? undefined)));
    app.bind(USER_RESOLVER, (scope) => () => scope.make(AuthManager).guard().user());
    app.bind(Authenticate, (scope) => new Authenticate(scope.make(AuthManager)));
    app.bind(EnsureGuest, (scope) => new EnsureGuest(scope.make(AuthManager)));
    app.bind(EnsureEmailIsVerified, (scope) => new EnsureEmailIsVerified(scope.make(AuthManager)));
    app.bind(CheckAbilities, (scope) => new CheckAbilities(scope.make(AuthManager)));
    app.bind(CheckForAnyAbility, (scope) => new CheckForAnyAbility(scope.make(AuthManager)));
    app.bind(Authorise, (scope) => new Authorise(scope.make(AuthManager), scope.make(AuthorisationGate)));
    app.singleton(AuthorisationGate, (container) => new AuthorisationGate({ container }));
    registerCommands(app, [MakeTokenTableCommand]);
    setAuthApplication(app);
  }

  override boot() {
    const app = this.app;
    const guard = authConfigOf(app.make(Config).get("auth")).defaults.guard;

    if(app.has(Router))
      app.make(Router)
        .aliasMiddleware("auth", Authenticate)
        .aliasMiddleware("guest", EnsureGuest)
        .aliasMiddleware("verified", EnsureEmailIsVerified)
        .aliasMiddleware("abilities", CheckAbilities)
        .aliasMiddleware("ability", CheckForAnyAbility)
        .aliasMiddleware("can", Authorise);

    if(app.has(SessionManager))
      app.make(SessionManager).resolveUserIdWith((session) => {
        const id = session.get(`login_${guard}`);

        return typeof id == "number" || typeof id == "string" ? id : null;
      });
  }
}
