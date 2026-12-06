import { Command } from "@coven-js/console";
import HealthManager from "#health/HealthManager";

// `doctor` (H42): the audit — whether the app is set up to run for real: APP_ENV, debug, the key, the session cookie, proxies, the database and its migrations, the cache, the queue, mail, the
// log, files and backups — each finding with what to do. It ends with 1 if there's a failure (with `--strict`, a warning too), for a deploy script to stop on.
export default class AuditCommand extends Command.signature(`doctor
  {--json : Write the findings as JSON}
  {--strict : Count a warning as a failure}`) {
  override readonly description = "Check the app is set up to run in production";

  async handle() {
    const findings = await this.app.make(HealthManager).audit();
    const failed = findings.filter(each => each.status == "fail").length;
    const warned = findings.filter(each => each.status == "warn").length;

    if(this.option("json") === true)
      this.line(JSON.stringify(findings, null, 2));
    else {
      for(const finding of findings) {
        this.line(`${finding.status == "ok" ? "  ok  " : finding.status == "warn" ? " warn " : " FAIL "} ${finding.rule.padEnd(12)} ${finding.message}`);

        if(finding.hint && finding.status != "ok")
          this.line(`${"".padEnd(20)}→ ${finding.hint}`);
      }

      this.line(`\n${failed} failed, ${warned} to look at, ${findings.length - failed - warned} fine.`);
    }

    return failed > 0 || (this.option("strict") === true && warned > 0) ? 1 : 0;
  }
}
