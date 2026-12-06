import { Config } from "@coven-js/config";
import { ServiceProvider } from "@coven-js/foundation";
import { registerCommands } from "@coven-js/console";
import { Response } from "@coven-js/http";
import type { Request } from "@coven-js/http";
import { Router } from "@coven-js/routing";
import AuditCommand from "#commands/AuditCommand";
import HealthCheckCommand from "#commands/HealthCheckCommand";
import HealthManager from "#health/HealthManager";
import { sameToken, setHealthApplication } from "#internal/health";

// An app's health (H42): the HealthManager, the checks Coven has for what the app has, the Health facade, `coven health:check` and `coven doctor`, and two routes — `GET /up`, which says the
// process answers (a supervisor's or a load balancer's liveness, and costs nothing), and `GET /health`, which runs the checks (503 if one the app can't serve without fails) and
// says what they found: just their statuses to anyone, and each one's words too to a caller with the configured token (`Authorization: Bearer …`, or `X-Health-Token`) — or to any
// caller while debugging. `config("health").routes = false` leaves the routes out.
export default class HealthServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(HealthManager, () => new HealthManager(app));
    setHealthApplication(app);
    registerCommands(app, [HealthCheckCommand, AuditCommand]);
  }

  override boot() {
    const manager = this.app.make(HealthManager).registerBuiltIn();

    if(!manager.config.routes || !this.app.has(Router))
      return;

    const router = this.app.make(Router);
    const debug = () => this.app.make(Config).get("app.debug") === true;

    router.get("/up", () => Response.json({ status: "ok" }));
    router.get("/health", async (request: Request) => {
      const report = await manager.run();
      const given = request.header("x-health-token") ?? String(request.header("authorization") ?? "").replace(/^Bearer\s+/i, "");
      const detailed = manager.config.token ? typeof given == "string" && given !== "" && sameToken(given, manager.config.token) : debug();
      const body = detailed ? report : { status: report.status, checks: Object.fromEntries(Object.entries(report.checks).map(([name, result]) => [name, result.status])), checkedAt: report.checkedAt };

      return Response.json(body, report.status == "fail" ? 503 : 200).header("Cache-Control", "no-store");
    });
  }
}
