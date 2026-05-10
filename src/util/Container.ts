import type { ContainerBinding, ContainerBindingFactory } from '#!';

export default class Container {
  private readonly bindings: Map<new (...args: any[]) => any, ContainerBinding<this, any>>;
  private readonly instances: Map<new (...args: any[]) => any, any>;

  constructor() {
    this.bindings = new Map;
    this.instances = new Map;
  }

  bind<TDependency extends Object, TAbstract extends new (...args: any[]) => TDependency = any>(abstract: TAbstract, concrete: ContainerBindingFactory<this, TDependency>, shared: boolean = false): void {
    if (this.bindings.has(abstract))
      throw new Error(`Binding already exists for ${abstract.name}`);

    this.bindings.set(abstract, { concrete, shared });
  }

  instance<TDependency extends Object, TAbstract extends new (...args: any[]) => TDependency = any>(abstract: TAbstract, instance: TDependency): void {
    if (this.instances.has(abstract))
      throw new Error(`Instance already exists for ${abstract.name}`);

    this.instances.set(abstract, instance);
  }

  singleton<TDependency extends Object, TAbstract extends new (...args: any[]) => TDependency = any>(abstract: TAbstract, concrete: ContainerBindingFactory<this, TDependency>): void {
    this.bind(abstract, concrete, true);
  }
}
