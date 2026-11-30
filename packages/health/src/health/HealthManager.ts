import type { Application } from "@coven-js/foundation";
import { Config } from "@coven-js/config";
import type { AuditFinding, AuditRule, HealthCheckFunction, HealthCheckOptions, HealthConfig, HealthReport, HealthResult } from "#health";
import { auditRules } from "#internal/audit";
import { builtInChecks } from "#internal/checks";
import { healthConfigOf, timed } from "#internal/health";

// An app's health (H42): its checks — each a function that says the part of the app it's for is working — run together, each with a time limit, into a report of what they found.
// The ones Coven knows (the database, the cache, the queue's backlog and failed jobs, a worker and a scheduler that have reported lately, the WebSocket server, the storage
// folder, the last backup) are added from what the app has and `config("health")` allows; an app adds its own with `check()`. `audit()` is the other half: not whether the app is
// working but whether it's set up to be run for real.
export default class HealthManager {
  readonly config: HealthConfig;
  private readonly app: Application;
  private readonly checks = new Map<string, { run: HealthCheckFunction; critical: boolean; timeout: number }>();
  private readonly rules = new Map<string, AuditRule>();

  constructor(app: Application) {
    this.app = app;
    this.config = healthConfigOf(app.make(Config).get("health"));
  }

  // Adds a check under a name, or replaces the one of that name. A `critical` one (the default) that fails makes the whole report `fail`.
  check(name: string, run: HealthCheckFunction, options: HealthCheckOptions = {}): this {
    this.checks.set(name, { run, critical: options.critical ?? true, timeout: options.timeout ?? this.config.thresholds.timeout });

    return this;
  }

  remove(name: string): this {
    this.checks.delete(name);

    return this;
  }

  names(): string[] {
    return [...this.checks.keys()];
  }

  // The checks the app has by itself, from what's registered and what the configuration allows.
  registerBuiltIn(): this {
    for(const [name, check] of Object.entries(builtInChecks(this.app, this.config)))
      if(!this.checks.has(name))
        this.check(name, check.run, { critical: check.critical });

    return this;
  }

  // Runs the checks at once, together. One that throws, or takes too long, is a failure of its own and the rest go on.
  async run(only?: readonly string[]): Promise<HealthReport> {
    const names = [...this.checks.keys()].filter(name => !only || only.includes(name));
    const results = await Promise.all(names.map(async (name): Promise<[string, HealthResult, boolean]> => {
      const { run, critical, timeout } = this.checks.get(name)!;

      return [name, await timed(() => run(this.app), timeout), critical];
    }));
    const checks = Object.fromEntries(results.map(([name, result]) => [name, result]));
    const failed = results.some(([, result, critical]) => result.status == "fail" && critical);
    const degraded = results.some(([, result]) => result.status != "ok");

    return { status: failed ? "fail" : degraded ? "degraded" : "ok", checks, checkedAt: new Date().toISOString() };
  }

  // A rule of the audit of your own: findings for what you'd want checked before the app is run for real.
  rule(name: string, run: AuditRule): this {
    this.rules.set(name, run);

    return this;
  }

  // The audit (`coven doctor`): what's wrong, or risky, about how the app is set up to run — its environment, session, HTTP and proxy settings, database, cache, queue, mail, log, files.
  async audit(): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for(const [name, run] of [...auditRules(), ...this.rules]) {
      try {
        findings.push(...await run(this.app));
      } catch(error) {
        findings.push({ rule: name, status: "fail", message: `The check itself failed: ${error instanceof Error ? error.message : String(error)}` });
      }
    }

    return findings;
  }
}
