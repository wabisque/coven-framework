import type { BindingKey } from "#container";

// A key for what has no class of its own: `const CONFIG = bindingKey<AppConfig>("config")`, then
// `app.instance(CONFIG, config)` and `app.make(CONFIG)`, typed. Two keys are two bindings, whatever their
// descriptions; the description names the key in the container's errors.
export function bindingKey<TValue>(description: string): BindingKey<TValue> {
  return { description };
}
