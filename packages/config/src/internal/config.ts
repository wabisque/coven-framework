import { existsSync, readdirSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { EnvSchema } from "#config";
import type Config from "#config/Config";
import { checkEnvironment, setEnvSchema } from "#internal/env";

// The Config config() reads: the one the app that booted last loaded (H6), as the Route facade's app is.
let current: Config | null = null;

export function setCurrentConfig(config: Config) {
  current = config;
}

export function currentConfig(): Config {
  if(!current)
    throw new Error("config() has no configuration to read: boot the app first (it loads config/ as it boots).");

  return current;
}

// What a dot path reaches: own keys only.
export function dataGet(data: unknown, path: string): unknown {
  let value = data;

  for(const key of path.split(".")) {
    if(typeof value != "object" || value === null || !Object.hasOwn(value, key))
      return undefined;

    value = Reflect.get(value, key);
  }

  return value;
}

// Sets what a dot path reaches, making plain objects on the way.
export function dataSet(target: object, path: string, value: unknown) {
  const keys = path.split(".");
  let current: object = target;

  if(keys.includes("__proto__"))
    return;

  keys.forEach((key, index) => {
    if(index == keys.length - 1) {
      Reflect.set(current, key, value);
      return;
    }

    const existing: unknown = Reflect.get(current, key);

    if(typeof existing == "object" && existing !== null && Object.hasOwn(current, key)) {
      current = existing;
      return;
    }

    const made = {};

    Reflect.set(current, key, made);
    current = made;
  });
}

// Loads the environment from `.env` files in `directory`, as Laravel does, with Node's own reader
// (process.loadEnvFile()): `.env.{APP_ENV}` first, when APP_ENV is set and the file is there, then `.env`.
// Neither overrides what the environment already has, so the real environment wins, then the specific
// file, then the general one. A file that isn't there is skipped. What a file sets may refer to another
// variable, `APP_URL=http://localhost:${APP_PORT}` or `${APP_PORT:-7777}`, which is filled in once they're all loaded (H42):
// by the real environment's value, or the file's, or the default after `:-`, or nothing.
export function loadEnvironment(directory: string) {
  const specific = process.env["APP_ENV"];
  const files = [specific ? `.env.${specific}` : null, ".env"].flatMap(name => name ? [join(directory, name)] : []);
  const before = new Set(Object.keys(process.env));
  const loaded = new Set<string>();

  for(const file of files) {
    if(!existsSync(file))
      continue;

    const known = new Set(Object.keys(process.env));

    process.loadEnvFile(file);

    for(const key of Object.keys(process.env))
      if(!known.has(key) && !before.has(key))
        loaded.add(key);
  }

  for(const key of loaded) {
    const value = process.env[key];

    if(value !== undefined && value.includes("${"))
      process.env[key] = expandVariables(value, new Set([key]));
  }
}

// `${NAME}` and `${NAME:-default}` in a value, replaced by the variable's value — itself expanded, a variable that refers back to itself (or round a ring) being nothing.
export function expandVariables(value: string, seen: Set<string>): string {
  return value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g, (_, name: string, fallback: string | undefined) => {
    if(seen.has(name))
      return fallback ?? "";

    const found = process.env[name];

    if(found === undefined || found === "")
      return fallback ?? "";

    return found.includes("${") ? expandVariables(found, new Set([...seen, name])) : found;
  });
}

// The extensions a config file can have; a `.d.ts` is a declaration, not one.
const CONFIG_FILE = /^(?!.*\.d\.[cm]?ts$).*\.(?:[cm]?js|[cm]?ts)$/;

// Every config file in `directory`, imported, by name (`database.ts` is `database`), in alphabetical order:
// each one's default export, which must be an object. Each load imports them afresh, so they read the
// environment as it is then (a test's, say). A directory that isn't there is no configuration.
export async function loadConfiguration(directory: string): Promise<Record<string, unknown>> {
  const items: Record<string, unknown> = {};

  if(!existsSync(directory))
    return items;

  const files = readdirSync(directory).filter(file => CONFIG_FILE.test(file)).sort();

  // The environment's declaration (H50) is read first, not as configuration: the variables are checked, and the config files' env() reads them as it says.
  const declaration = files.find(file => basename(file, extname(file)) == "env");

  setEnvSchema(null);

  if(declaration) {
    const module: unknown = await import(pathToFileURL(join(directory, declaration)).href);
    const value: unknown = typeof module == "object" && module !== null ? Reflect.get(module, "default") : undefined;

    if(typeof value != "object" || value === null || Array.isArray(value))
      throw new Error(`config/${declaration} must export its variables, from defineEnv(), as its default export.`);

    const next: EnvSchema = Object.fromEntries(Object.entries(value));

    checkEnvironment(next);
    setEnvSchema(next);
  }

  for(const file of files) {
    const name = basename(file, extname(file));

    if(file == declaration)
      continue;

    if(Object.hasOwn(items, name))
      throw new Error(`config/ has two files for "${name}"; keep one.`);

    const url = pathToFileURL(join(directory, file));

    url.searchParams.set("coven-config", String(++loads));

    const module: unknown = await import(url.href);
    const value: unknown = typeof module == "object" && module !== null ? Reflect.get(module, "default") : undefined;

    if(typeof value != "object" || value === null || Array.isArray(value))
      throw new Error(`config/${file} must export an object as its default export.`);

    items[name] = value;
  }

  return items;
}

let loads = 0;
