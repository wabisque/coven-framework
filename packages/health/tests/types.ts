// What TypeScript makes of health (H42): a check is a function of the app giving nothing, a boolean or a status; its options say whether it's critical and how long it has; the
// report and the audit's findings. Checked by `tsc -p packages/health/tests`, never run.
import { Health, HealthManager } from "@coven-js/health";
import type { AuditFinding, HealthCheckFunction, HealthReport } from "@coven-js/health";

export async function health(manager: HealthManager) {
  const ping: HealthCheckFunction = async () => ({ status: "warn", message: "slow" });

  Health.check("payments", ping, { critical: false, timeout: 500 });
  Health.check("flag", () => true);
  Health.check("quiet", () => {});
  // @ts-expect-error: a check is a function, not a boolean.
  Health.check("wrong", true);
  // @ts-expect-error: a status is ok, warn or fail.
  Health.check("odd", () => ({ status: "fine" }));
  // @ts-expect-error: critical is a boolean.
  Health.check("odd", () => true, { critical: "yes" });

  const report: HealthReport = await Health.run();
  const status: "ok" | "degraded" | "fail" = report.status;
  const findings: AuditFinding[] = await manager.audit();

  manager.rule("mine", () => [{ rule: "mine", status: "ok", message: "fine" }]);
  // @ts-expect-error: a finding needs its message.
  manager.rule("bad", () => [{ rule: "bad", status: "ok" }]);

  return [status, findings.map(finding => finding.hint)];
}
