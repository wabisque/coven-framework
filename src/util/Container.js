/**
 * @import { ContainerBinding, ContainerBindingFactory } from '#~/index.js';
 */

export default class Container {
  /**
   * @private
   * @readonly
   * @type {Map<new (...args: *[]) => *, ContainerBinding<this, *>>}
   */
  _bindings;
  /**
   * @private
   * @readonly
   * @type {Map<new (...args: *[]) => *, *>}
   */
  _instances;
  /**
   * @private
   * @readonly
   * @type {Set<new (...args: *[]) => *>}
   */
  _tracks;

  constructor() {
    this._bindings = new Map;
    this._instances = new Map;
    this._tracks = new Set;
  }

  /**
   * @template {Object} [TValue = *]
   * 
   * @overload
   * @param {new (...args: *[]) => TValue} abstract
   * @param {boolean} [shared = false]
   * @returns {void}
   * 
   * @overload
   * @param {new (...args: *[]) => TValue} abstract
   * @param {ContainerBindingFactory<this, TValue> | (new (...args: *[]) => TValue)} concrete
   * @param {boolean} [shared = false]
   * @returns {void}
   * 
   * @param {new (...args: *[]) => TValue} abstract 
   * @param  {[shared?: boolean] | [concrete: ContainerBindingFactory<this, TValue> | (new (...args: *[]) => TValue), shared?: boolean]} args 
   * @returns {void}
   */
  bind(abstract, ...args) {
    if (this._bindings.has(abstract))
      throw new Error(`Binding [${abstract.name}] already exists.`);

    const concrete = typeof args[0] == 'function' ? args[0] : abstract;
    const shared = (typeof args[0] == 'function' ? args[1] : args[0]) ?? false;

    this._bindings.set(abstract, { concrete, shared });
  }

  /**
   * @template {Object} [TValue = *]
   * 
   * @param {new (...args: *[]) => TValue} abstract
   * @returns {boolean}
   */
  has(abstract) {
    return this._bindings.has(abstract) || this._instances.has(abstract);
  }

  /**
   * @template {Object} [TValue = *]
   * 
   * @param {new (...args: *[]) => TValue} abstract
   * @param {TValue} instance
   * @returns {void}
   */
  instance(abstract, instance) {
    if (this._instances.has(abstract))
      throw new Error(`Instance [${abstract.name}] already set.`);

    this._instances.set(abstract, instance);
  }

  /**
   * @template {Object} [TValue = *]
   * @template {new (...args: *[]) => TValue} [TAbstract = new (...args: *[]) => TValue]
   * 
   * @param {TAbstract} abstract
   * @param {Partial<ConstructorParameters<TAbstract>>} args
   * @returns {TValue}
   */
  make(abstract, ...args) {
    if (this._instances.has(abstract))
      return this._instances.get(abstract);

    if (this._tracks.has(abstract))
      throw new Error(`Circular dependency detected: [${abstract.name}]`);

    try {
      const binding = this._bindings.get(abstract) ?? { concrete: abstract, shared: false };
      const instance = abstract != binding.concrete && !abstract.isPrototypeOf(binding.concrete)
        ? /** @type {ContainerBindingFactory<this, TValue>} */ (binding.concrete)(this, ...args)
        : ('__dependencies__' in binding.concrete && Array.isArray(binding.concrete['__dependencies__'])
          ? new /** @type {TAbstract} */(binding.concrete)(...binding.concrete.__dependencies__.map((dependency, index) => args[index] ?? (!dependency.prototype
            ? dependency()
            : this.make(dependency))))
          : new /** @type {TAbstract} */(binding.concrete)(...args));

      if (binding.shared)
        this._instances.set(abstract, instance);

      return instance;
    } finally {
      this._tracks.delete(abstract);
    }
  }

  /**
   * @template {Object} [TValue = *]
   * 
   * @param {new (...args: *[]) => TValue} abstract
   * @param {ContainerBindingFactory<this, TValue> | (new (...args: *[]) => TValue)} [concrete = abstract]
   * @returns {void}
   */
  singleton(abstract, concrete = abstract) {
    this.bind(abstract, concrete, true);
  }
}
