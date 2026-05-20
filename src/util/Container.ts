import type { ContainerBinding, ContainerBindingFactory } from '#!';

export default class Container {
  private readonly bindings: Map<new (...args: any[]) => any, ContainerBinding<this, any>>;
  private readonly instances: Map<new (...args: any[]) => any, any>;
  private readonly tracked: (new (...args: any[]) => any)[];

  constructor() {
    this.bindings = new Map;
    this.instances = new Map;
    this.tracked = [];
  }

  bind<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract, shared: boolean): void;
  bind<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract, concrete: ContainerBindingFactory<this, InstanceType<typeof abstract>> | typeof abstract, shared: boolean): void;
  bind<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract, sharedOrConcrete?: boolean | ContainerBindingFactory<this, InstanceType<typeof abstract>> | typeof abstract, shared: boolean = false): void {
    if (this.bindings.has(abstract))
      throw new Error(`Cannot bind "${abstract.name}". Binding already exists.`);

    let concrete = typeof sharedOrConcrete == 'function' ? sharedOrConcrete : abstract;

    if (concrete == abstract)
      shared = sharedOrConcrete as boolean ?? false;

    this.bindings.set(abstract, { concrete, shared });
  }

  has<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract): boolean {
    return this.bindings.has(abstract) || this.instances.has(abstract);
  }

  instance<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract, instance: InstanceType<typeof abstract>): void {
    if (this.instances.has(abstract))
      throw new Error(`Cannot set instance for "${abstract.name}". Instance already exists.`);

    this.instances.set(abstract, instance);
  }

  make<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract, ...args: Partial<ConstructorParameters<typeof abstract>>): InstanceType<typeof abstract> {
    if (this.instances.has(abstract))
      return this.instances.get(abstract);

    if (this.tracked.includes(abstract))
      throw new Error(`Circular dependency detected while resolving "${abstract.name}". Check your constructor dependencies for cycles.`);

    this.tracked.push(abstract);

    try {
      const binding = this.bindings.get(abstract) ?? { concrete: abstract, shared: false };
      let instance: InstanceType<typeof abstract>;

      if (abstract != binding.concrete && !abstract.prototype.isPrototypeOf(binding.concrete.prototype))
        instance = (binding.concrete as ContainerBindingFactory)(this, ...args);
      else if ('__dependencies__' in binding.concrete && Array.isArray(binding.concrete['__dependencies__'])) {
        instance = new (binding.concrete as typeof abstract)(...(binding.concrete.__dependencies__ as any[])
          .map((dependency, index) => args[index]
            ?? (!dependency.prototype ? dependency() : this.make(dependency))));
      } else
        instance = new (binding.concrete as typeof abstract)(...args);

      if (binding.shared)
        this.instances.set(abstract, instance);

      return instance;
    } finally {
      this.tracked.splice(this.tracked.indexOf(abstract), 1);
    }
  }

  singleton<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract, concrete: ContainerBindingFactory<this, typeof abstract> | typeof abstract = abstract): void {
    this.bind(abstract, concrete, true);
  }
}
