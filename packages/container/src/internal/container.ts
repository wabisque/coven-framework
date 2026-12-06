import type { Abstract, BindingFactory, Lifetime } from "#container";

// A binding as the container keeps it: what it's keyed by, and how its value is made (a factory and how
// long what it makes is kept), or the value itself, for an instance.
export type Binding<TValue> =
  | { readonly key: Abstract<TValue>; readonly lifetime: Lifetime; readonly factory: BindingFactory<TValue> }
  | { readonly key: Abstract<TValue>; readonly lifetime: "instance"; readonly value: TValue };

// A value the container has made and keeps: a singleton's, a scoped binding's in its scope.
export interface Made<TValue> {
  readonly key: Abstract<TValue>;
  readonly value: TValue;
}

// Whether a binding, or a value, the container keeps is `key`'s. It keeps each in a map by its key, and only
// ever stores one under the key it was given with, typed by it; so being under the key makes it the key's.
export function bindingOf<TValue>(binding: Binding<unknown>, key: Abstract<TValue>): binding is Binding<TValue> {
  return binding.key === key;
}

export function madeOf<TValue>(made: Made<unknown>, key: Abstract<TValue>): made is Made<TValue> {
  return made.key === key;
}

// How a key is named in an error: a class by its name, a key by its description.
export function nameOf(key: Abstract<unknown>) {
  return typeof key == "function" ? key.name || "an unnamed class" : key.description;
}
