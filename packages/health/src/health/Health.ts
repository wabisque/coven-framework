import type { HealthCheckFunction, HealthCheckOptions, HealthReport } from "#health";
import HealthManager from "#health/HealthManager";
import { healthApplication } from "#internal/health";

// The Health facade (H42): the checks of the app that last registered HealthServiceProvider — `Health.check("payments", async () => await gateway.ping())`, and `Health.run()` for what
// they find, which `/health` and `coven health:check` show.
export default class Health {
  static check(name: string, run: HealthCheckFunction, options?: HealthCheckOptions): HealthManager {
    return healthApplication().make(HealthManager).check(name, run, options);
  }

  static run(only?: readonly string[]): Promise<HealthReport> {
    return healthApplication().make(HealthManager).run(only);
  }
}
