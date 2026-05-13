import type { ContainerBinding, ContainerBindingFactory } from "#!";

export default class Container {
  private readonly bindings: Map<new (...args: any[]) => any, ContainerBinding<this, any>>;
  private readonly instances: Map<new (...args: any[]) => any, any>;
  private readonly tracked: Set<new (...args: any[]) => any>;

  constructor() {
    this.bindings = new Map;
    this.instances = new Map;
    this.tracked = new Set;
  }

  bind<TDependency extends Object, TAbstract extends new (...args: any[]) => TDependency = any>(abstract: TAbstract, concrete: ContainerBindingFactory<this, TDependency>, shared: boolean = false): void {
    if (this.bindings.has(abstract))
      throw new Error(`Cannot bind "${abstract.name}". Binding already exists.`);

    this.bindings.set(abstract, { concrete, shared });
  }

  has<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract): boolean {
    return this.bindings.has(abstract) || this.instances.has(abstract);
  }

  instance<TDependency extends Object, TAbstract extends new (...args: any[]) => TDependency = any>(abstract: TAbstract, instance: TDependency): void {
    if (this.instances.has(abstract))
      throw new Error(`Cannot set instance for "${abstract.name}". Instance already exists.`);

    this.instances.set(abstract, instance);
  }

  make<TDependency extends Object, TAbstract extends new (...args: any[]) => TDependency = any>(abstract: TAbstract): TDependency {
    if (this.instances.has(abstract))
      return this.instances.get(abstract);

    if (this.tracked.has(abstract))
      throw new Error(`Circular dependency detected while resolving "${abstract.name}". Check your constructor dependencies for cycles.`);

    if (this.bindings.has(abstract)) {
      this.tracked.add(abstract);

      try {
        const binding: ContainerBinding<this, TDependency> = this.bindings.get(abstract)!;
        const instance = binding.concrete(this);

        if (binding.shared)
          this.instances.set(abstract, instance);

        return instance;
      } catch (error: any) {
        throw error;
      } finally {
        this.tracked.delete(abstract);
      }
    }

    throw new Error(`Cannot make "${abstract.name}". No binding or instance found.`);
  }

  singleton<TDependency extends Object, TAbstract extends new (...args: any[]) => TDependency = any>(abstract: TAbstract, concrete: ContainerBindingFactory<this, TDependency>): void {
    this.bind(abstract, concrete, true);
  }
}
