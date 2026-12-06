import { Config } from "@coven-js/config";
import { ServiceProvider } from "@coven-js/foundation";
import { HTTP_HANDLER } from "@coven-js/http";
import Router from "#routing/Router";
import ValidateSignature from "#routing/ValidateSignature";
import { setRouteApplication } from "#internal/routing";
import { corsSettingsOf, headerSettingsOf } from "#internal/security";

// Routing for an app (H3): its Router, made once, bound as what answers its requests (so `serve(app)` needs no
// handler), with the `signed` middleware aliased (H22); and the Route and URL facades pointed at it.
export default class RoutingServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(Router, () => new Router().aliasMiddleware("signed", ValidateSignature));
    app.bind(ValidateSignature, () => new ValidateSignature(app));
    app.instance(HTTP_HANDLER, (request, scope) => app.make(Router).handle(request, scope));
    setRouteApplication(app);
  }

  // The security and CORS settings, checked at boot, so a wrong one stops the app starting — not every request answering 500.
  override boot() {
    const config = this.app.make(Config);

    headerSettingsOf(config.get("security.headers"));
    corsSettingsOf(config.get("cors"));
  }
}
