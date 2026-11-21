import type { Many } from "#factories";

// How many models each factory class has made, for a factory's index.
export const counters = new WeakMap<object, number>();

// Whether a factory copied by count() is the counted factory its type says, which it is: its make() and
// create() give collections once it has an amount.
export function isMany<TFactory, TModel>(value: TFactory): value is Many<TFactory, TModel> {
  return value !== null;
}

// Whether what a factory made is what its make() or create() says, which it is: a model, or after count() — as
// Many's make() and create() say — a collection of them.
export function isMade<TModel>(value: unknown): value is TModel {
  return typeof value == "object" && value !== null;
}

// Whether the class Factory.for() made is the class its type says, which it is: a factory of the model, its
// model given to the constructor.
export function isFactoryClass<TClass>(value: unknown): value is TClass {
  return typeof value == "function";
}
