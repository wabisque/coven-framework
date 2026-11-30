import type { ConfigKey, ConfigValue, EnvValue } from "#config";
import type Config from "#config/Config";
import { currentConfig } from "#internal/config";

// What the environment has for `key` (H6), for config files, as Laravel's env(): the fallback when it has
// nothing; "null" and "(null)" are nothing, "empty" and "(empty)" an empty string. A fallback says what's
// wanted, and so the type: a boolean's reads "true", "(true)" and "1" as true, "false", "(false)" and "0" as
// false, and anything else as the fallback; a number's reads a number, and anything else as the fallback;
// otherwise it's the text.
export function env(key: string): string | undefined;
export function env<TFallback extends string | number | boolean | null>(key: string, fallback: TFallback): EnvValue<TFallback>;
export function env(key: string, fallback?: string | number | boolean | null): string | number | boolean | null | undefined {
  const raw = process.env[key];

  if(raw === undefined)
    return fallback;

  const text = raw.trim().toLowerCase();

  if(typeof fallback == "boolean") {
    if(["true", "(true)", "1"].includes(text))
      return true;

    if(["false", "(false)", "0"].includes(text))
      return false;

    return fallback;
  }

  if(text == "null" || text == "(null)")
    return fallback;

  if(text == "empty" || text == "(empty)")
    return "";

  if(typeof fallback == "number") {
    const number = Number(raw);

    return raw.trim() !== "" && Number.isFinite(number) ? number : fallback;
  }

  return raw;
}

// The app's configuration (H6), as Laravel's config(): by a dot path, typed by CovenConfig — `config("app.debug")`
// — with a fallback for nothing there; or, without a key, the Config itself. It reads the configuration the
// app that booted last loaded.
export function config(): Config;
export function config<TKey extends ConfigKey>(key: TKey): ConfigValue<TKey>;
export function config<TKey extends ConfigKey, TFallback>(key: TKey, fallback: TFallback): Exclude<ConfigValue<TKey>, undefined> | TFallback;
export function config(key?: ConfigKey, fallback?: unknown): unknown {
  const current = currentConfig();

  return key === undefined ? current : current.get(key, fallback);
}
