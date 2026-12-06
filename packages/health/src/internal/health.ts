import { timingSafeEqual } from "node:crypto";
import type { Application } from "@coven-js/foundation";
import type { HealthConfig, HealthOutcome, HealthResult, HealthStatus } from "#health";

let facadeApp: Application | null = null;

// The app the Health facade works for: the one that last registered HealthServiceProvider.
export function setHealthApplication(app: Application) {
  facadeApp = app;
}

export function healthApplication(): Application {
  if(!facadeApp)
    throw new Error("Health has no app: register HealthServiceProvider with the app first.");

  return facadeApp;
}

const CHECKS = ["database", "cache", "queue", "worker", "schedule", "websockets", "storage", "backup"] as const;

// `config("health")` read and checked: a wrong value is an error naming it, at boot.
export function healthConfigOf(value: unknown): HealthConfig {
  const given = value === undefined || value === null ? {} : value;

  if(typeof given != "object" || Array.isArray(given))
    throw new Error("The health configuration must be an object: config/health.ts's default export.");

  const { routes = true, token = null, checks = {}, thresholds = {} } = given as Record<string, unknown>;

  if(token !== null && token !== "" && (typeof token != "string" || token.length < 16))
    throw new Error("The health configuration's token must be at least 16 characters, or null for none: it shows anyone who has it how the app is doing inside.");

  if(typeof checks != "object" || checks === null || Array.isArray(checks))
    throw new Error("The health configuration's checks must be an object of check names to true or false.");

  for(const name of Object.keys(checks))
    if(!(CHECKS as readonly string[]).includes(name))
      throw new Error(`The health configuration's checks has no "${name}": ${CHECKS.join(", ")}.`);

  if(typeof thresholds != "object" || thresholds === null || Array.isArray(thresholds))
    throw new Error("The health configuration's thresholds must be an object.");

  const limit = (name: string, fallback: number) => {
    const number = (thresholds as Record<string, unknown>)[name];

    if(number === undefined || number === null || number === "")
      return fallback;

    if(typeof number != "number" || !Number.isFinite(number) || number < 0)
      throw new Error(`The health configuration's thresholds.${name} must be a number, 0 or more.`);

    return number;
  };

  for(const name of Object.keys(thresholds))
    if(!["timeout", "queueBacklog", "failedJobs", "workerAge", "scheduleAge", "backupAge"].includes(name))
      throw new Error(`The health configuration's thresholds has no "${name}": timeout (milliseconds), queueBacklog, workerAge, scheduleAge, backupAge (seconds), failedJobs.`);

  const enabled = Object.fromEntries(CHECKS.map(name => [name, (checks as Record<string, unknown>)[name] !== false])) as HealthConfig["checks"];

  return {
    routes: routes !== false,
    token: typeof token == "string" && token ? token : null,
    checks: enabled,
    thresholds: { timeout: limit("timeout", 3000), queueBacklog: limit("queueBacklog", 300), failedJobs: limit("failedJobs", 50), workerAge: limit("workerAge", 120), scheduleAge: limit("scheduleAge", 180), backupAge: limit("backupAge", 93_600) },
  };
}

// A check's outcome as a status and a message.
export function outcomeOf(outcome: HealthOutcome): { status: HealthStatus; message?: string } {
  if(outcome === undefined || outcome === true)
    return { status: "ok" };

  if(outcome === false)
    return { status: "fail", message: "It failed." };

  const result: { status: HealthStatus; message?: string } = { status: outcome.status ?? "ok" };

  if(outcome.message !== undefined)
    result.message = outcome.message;

  return result;
}

// Runs one check, with its time: it ends as a failure if it throws, or takes too long.
export async function timed(run: () => HealthOutcome | Promise<HealthOutcome>, timeout: number): Promise<HealthResult> {
  const started = performance.now();
  let timer: NodeJS.Timeout | undefined;

  try {
    const outcome = await Promise.race([
      Promise.resolve().then(run),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`It took longer than ${timeout} ms.`)), timeout);
      }),
    ]);

    return { ...outcomeOf(outcome), milliseconds: Math.round(performance.now() - started) };
  } catch(error) {
    return { status: "fail", message: error instanceof Error ? error.message : String(error), milliseconds: Math.round(performance.now() - started) };
  } finally {
    clearTimeout(timer);
  }
}

// Whether a token a caller gave is the one configured, compared without telling how much of it matched.
export function sameToken(given: string, expected: string): boolean {
  const left = Buffer.from(given);
  const right = Buffer.from(expected);

  return left.length == right.length && timingSafeEqual(left, right);
}

// A table or column name from the configuration, as something safe to put in a query.
export function identifier(name: unknown, what: string): string {
  if(typeof name != "string" || !/^[A-Za-z0-9_]+$/.test(name))
    throw new Error(`The ${what} must be a plain name: letters, digits and underscores.`);

  return `\`${name}\``;
}
