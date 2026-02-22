/**
 * @import { ContainerBinding, ContainerBindingFactory } from '#~/index.js';
 */
export default class Container {
    /**
     * @private
     * @readonly
     * @type {Map<new (...args: *[]) => *, ContainerBinding<this, *>>}
     */
    private readonly _bindings;
    /**
     * @private
     * @readonly
     * @type {Map<new (...args: *[]) => *, *>}
     */
    private readonly _instances;
    /**
     * @private
     * @readonly
     * @type {Set<new (...args: *[]) => *>}
     */
    private readonly _tracks;
    /**
     * @template {*} [TValue = *]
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
    bind<TValue extends unknown = any>(abstract: new (...args: any[]) => TValue, shared?: boolean | undefined): void;
    /**
     * @template {*} [TValue = *]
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
    bind<TValue extends unknown = any>(abstract: new (...args: any[]) => TValue, concrete: ContainerBindingFactory<this, TValue> | (new (...args: any[]) => TValue), shared?: boolean | undefined): void;
    /**
     * @template {*} [TValue = *]
     *
     * @param {new (...args: *[]) => TValue} abstract
     * @returns {boolean}
     */
    has<TValue extends unknown = any>(abstract: new (...args: any[]) => TValue): boolean;
    /**
     * @template {*} [TValue = *]
     *
     * @param {new (...args: *[]) => TValue} abstract
     * @param {TValue} instance
     * @returns {void}
     */
    instance<TValue extends unknown = any>(abstract: new (...args: any[]) => TValue, instance: TValue): void;
    /**
     * @template {*} [TValue = *]
     *
     * @param {new (...args: *[]) => TValue} abstract
     * @param {ConstructorParameters<abstract>} args
     * @returns {TValue}
     */
    make<TValue extends unknown = any>(abstract: new (...args: any[]) => TValue, ...args: ConstructorParameters<new (...args: any[]) => TValue>): TValue;
    /**
     * @template {*} [TValue = *]
     *
     * @param {new (...args: *[]) => TValue} abstract
     * @param {ContainerBindingFactory<this, TValue> | (new (...args: *[]) => TValue)} [concrete = abstract]
     * @returns {void}
     */
    singleton<TValue extends unknown = any>(abstract: new (...args: any[]) => TValue, concrete?: ContainerBindingFactory<this, TValue> | (new (...args: any[]) => TValue)): void;
}
import type { ContainerBindingFactory } from '#~/index.js';
//# sourceMappingURL=Container.d.ts.map