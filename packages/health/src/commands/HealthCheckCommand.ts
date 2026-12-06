import { Command } from "@coven-js/console";
import HealthManager from "#health/HealthManager";

// `health:check` (H42): runs the app's checks and says what they found, one line each. It ends with 1 if one the app can't serve without failed — with `--strict`, if anything isn't ok —
// so a deploy script, a supervisor's start-up check or a monitor can use it; `--wait=30` tries again for that many seconds until the app is healthy (a deploy waiting for it to start).
export default class HealthCheckCommand extends Command.signature(`health:check
  {--json : Write the report as JSON}
  {--strict : Count a warning as a failure}
  {--wait=0 : Keep trying for this many seconds until it's healthy}`) {
  override readonly description = "Run the health checks";

  async handle() {
    const manager = this.app.make(HealthManager);
    const wait = Number(this.option("wait") || 0);
    const strict = this.option("strict") === true;
    const deadline = Date.now() + wait * 1000;
    let report = await manager.run();

    while((report.status == "fail" || (strict && report.status != "ok")) && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      report = await manager.run();
    }

    if(this.option("json") === true)
      this.line(JSON.stringify(report, null, 2));
    else {
      for(const [name, result] of Object.entries(report.checks))
        this.line(`${result.status == "ok" ? "  ok  " : result.status == "warn" ? " warn " : " FAIL "} ${name.padEnd(12)} ${String(result.milliseconds).padStart(5)} ms  ${result.message ?? ""}`.trimEnd());

      this.line(`\n${report.status == "ok" ? "Healthy." : report.status == "degraded" ? "Degraded: the app serves, and something needs a look." : "Unhealthy: the app can't serve."}`);
    }

    return report.status == "fail" || (strict && report.status != "ok") ? 1 : 0;
  }
}
