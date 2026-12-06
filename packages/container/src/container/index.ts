import type Container from "#container/Container";

export { default as Container } from "#container/Container";
export { default as ContainerError } from "#container/ContainerError";

// What has no class of its own to be bound by (H1), made by bindingKey(): a configuration object, a list.
// `TValue` is the type of what's bound to it, which make() gives back without a cast. `type` is never set;
// it only carries `TValue`.
export interface BindingKey<TValue> {
  readonly description: string;
  readonly type?: () => TValue;
}

// What a binding is keyed by: a class (abstract ones too, bound to one that extends them), or a key.
export type Abstract<TValue> = BindingKey<TValue> | (abstract new (...args: never[]) => TValue);

// What makes a binding's value, given the container making it, to make what it depends on.
export type BindingFactory<TValue> = (container: Container) => TValue;

// How long what a binding makes is kept: made each time, once, or once per scope (H1).
export type Lifetime = "transient" | "singleton" | "scoped";
