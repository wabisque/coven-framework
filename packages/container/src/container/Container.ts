import type { Abstract, BindingFactory } from "#container";
import ContainerError from "#container/ContainerError";
import type { Binding, Made } from "#internal/container";
import { bindingOf, madeOf, nameOf } from "#internal/container";

// The service container (H1). A binding is keyed by a class or a key from bindingKey(), and makes its value
// with a factory: each time it's asked for (bind), once (singleton), or once per scope (scoped); or it's a
// value bound as it is (instance). make() gives what's bound to a key, typed by it, without a cast.
//
// A scope, from scope(), is a container of its own over this one: it reads this one's bindings, keeps its
// own scoped values, and can bind its own (the request it's for). Step 2 opens one per request.
export default class Container {
  private parent: Container | null = null;
  private readonly bindings = new Map<Abstract<unknown>, Binding<unknown>>();
  private readonly made = new Map<Abstract<unknown>, Made<unknown>>();
  // The keys being made, outermost first, shared by a container and its scopes: a key asked for again while
  // it's being made needs itself, and would never be made.
  private resolving: Abstract<unknown>[] = [];

  // Made each time it's asked for.
  bind<TValue>(key: Abstract<TValue>, factory: BindingFactory<NoInfer<TValue>>) {
    this.set({ key, lifetime: "transient", factory });
  }

  // Made the first time it's asked for, by this container, and kept by it: a scope gets the same value.
  singleton<TValue>(key: Abstract<TValue>, factory: BindingFactory<NoInfer<TValue>>) {
    this.set({ key, lifetime: "singleton", factory });
  }

  // Made the first time a scope asks for it, by that scope, and kept by it: each scope gets its own.
  scoped<TValue>(key: Abstract<TValue>, factory: BindingFactory<NoInfer<TValue>>) {
    this.set({ key, lifetime: "scoped", factory });
  }

  // Bound as it is.
  instance<TValue>(key: Abstract<TValue>, value: NoInfer<TValue>) {
    this.set({ key, lifetime: "instance", value });
  }

  // Whether anything is bound to the key, here or in the containers this one is a scope of.
  has(key: Abstract<unknown>): boolean {
    return this.bindings.has(key) || (this.parent?.has(key) ?? false);
  }

  // What's bound to the key, made as its binding says. A singleton is made by the container it's bound in, so
  // it can't hold on to a scope's values; a scoped binding can only be made in a scope.
  make<TValue>(key: Abstract<TValue>): TValue {
    const found = this.find(key);

    if(!found)
      throw new ContainerError(`Nothing is bound to ${nameOf(key)}.`);

    const { owner, binding } = found;

    if(binding.lifetime == "instance")
      return binding.value;

    if(binding.lifetime == "transient")
      return this.build(key, binding.factory);

    if(binding.lifetime == "scoped" && !this.parent)
      throw new ContainerError(`${nameOf(key)} is scoped, so it's made in a scope (from scope()), not here.`);

    const keeper = binding.lifetime == "singleton" ? owner : this;
    const kept = keeper.kept(key);

    if(kept)
      return kept.value;

    const value = keeper.build(key, binding.factory);

    keeper.made.set(key, { key, value });

    return value;
  }

  // A scope over this container (see above).
  scope(): Container {
    const scope = new Container();

    scope.parent = this;
    scope.resolving = this.resolving;

    return scope;
  }

  // Binding a key again replaces its binding here, and what was made from the old one, so a test can swap one.
  private set<TValue>(binding: Binding<TValue>) {
    this.bindings.set(binding.key, binding);
    this.made.delete(binding.key);
  }

  // The key's binding, here or in the nearest container this one is a scope of, and the container it's in.
  private find<TValue>(key: Abstract<TValue>): { owner: Container; binding: Binding<TValue> } | null {
    for(let container: Container | null = this; container; container = container.parent) {
      const binding = container.bindings.get(key);

      if(binding && bindingOf(binding, key))
        return { owner: container, binding };
    }

    return null;
  }

  private kept<TValue>(key: Abstract<TValue>): Made<TValue> | null {
    const made = this.made.get(key);

    return made && madeOf(made, key) ? made : null;
  }

  // Runs a factory with this container, so what it makes in turn is made here; a key it needs that's already
  // being made is a cycle, named from where it starts.
  private build<TValue>(key: Abstract<TValue>, factory: BindingFactory<TValue>): TValue {
    const start = this.resolving.indexOf(key);

    if(start != -1)
      throw new ContainerError(`${nameOf(key)} needs itself to be made: ${[...this.resolving.slice(start), key].map(nameOf).join(" → ")}.`);

    this.resolving.push(key);

    try {
      return factory(this);
    } finally {
      this.resolving.pop();
    }
  }
}
