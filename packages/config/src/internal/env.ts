import type { EnvSchema } from "#config";

// The environment's declared variables (H50): config/env.ts's schema, set as the configuration loads, so env() reads a declared variable as its type says and the app can't start without the ones it needs.
let schema: EnvSchema | null = null;

export function setEnvSchema(next: EnvSchema | null) {
  schema = next;
}

export function envSchema(): EnvSchema | null {
  return schema;
}

interface Spec {
  readonly type: "string" | "number" | "boolean";
  readonly optional: boolean;
  readonly values: readonly string[] | null;
  readonly fallback: string | number | boolean | undefined;
}

export function specOf(declared: unknown): Spec {
  if(typeof declared == "string") {
    const optional = declared.endsWith("?");
    const type = optional ? declared.slice(0, -1) : declared;

    if(type == "string" || type == "number" || type == "boolean")
      return { type, optional, values: null, fallback: undefined };
  }

  if(typeof declared == "object" && declared !== null) {
    const type: unknown = Reflect.get(declared, "type");
    const values: unknown = Reflect.get(declared, "values");
    const fallback: unknown = Reflect.get(declared, "default");

    if(type === "string" || type === "number" || type === "boolean") {
      return {
        type: type satisfies Spec["type"],
        optional: fallback !== undefined,
        values: Array.isArray(values) ? values.map(String) : null,
        fallback: typeof fallback == "string" || typeof fallback == "number" || typeof fallback == "boolean" ? fallback : undefined,
      };
    }
  }

  throw new Error(`config/env.ts: ${JSON.stringify(declared)} isn't a type a variable can have: "string", "number", "boolean" (each with a "?" for one that may be missing), or { type, default, values }.`);
}

// A variable's value as its type says, or undefined for one that isn't a value of it (a number that isn't, a boolean that isn't one of true/false/1/0, a string that isn't one of the values).
function read(raw: string, spec: Spec): string | number | boolean | undefined {
  const text = raw.trim().toLowerCase();

  if(spec.type == "boolean") {
    if(["true", "(true)", "1"].includes(text))
      return true;

    return ["false", "(false)", "0"].includes(text) ? false : undefined;
  }

  if(spec.type == "number") {
    const number = Number(raw);

    return raw.trim() !== "" && Number.isFinite(number) ? number : undefined;
  }

  if(text == "empty" || text == "(empty)")
    return "";

  return spec.values && !spec.values.includes(raw) ? undefined : raw;
}

// What the environment has for a declared variable, as its type says: the default for nothing, undefined for an optional one with none. Not a declared variable: `found: false`.
export function declared(key: string): { found: false } | { found: true; value: string | number | boolean | undefined } {
  if(!schema || !Object.hasOwn(schema, key))
    return { found: false };

  const spec = specOf(schema[key]);
  const raw = process.env[key];

  if(raw === undefined || ["null", "(null)"].includes(raw.trim().toLowerCase()))
    return { found: true, value: spec.fallback };

  return { found: true, value: read(raw, spec) ?? spec.fallback };
}

// Every declared variable the environment doesn't have right, in one error: the ones it lacks, and the ones that aren't their type.
export function checkEnvironment(next: EnvSchema) {
  const problems: string[] = [];

  for(const [key, declaredSpec] of Object.entries(next)) {
    const spec = specOf(declaredSpec);
    const raw = process.env[key];

    if(raw === undefined || ["null", "(null)"].includes(raw.trim().toLowerCase())) {
      if(!spec.optional)
        problems.push(`${key} is missing (a ${spec.type}).`);

      continue;
    }

    if(read(raw, spec) === undefined)
      problems.push(spec.values && spec.type == "string" ? `${key} must be one of ${spec.values.join(", ")}.` : `${key} must be a ${spec.type}.`);
  }

  if(problems.length)
    throw new Error(`The environment doesn't match config/env.ts:\n- ${problems.join("\n- ")}`);
}
