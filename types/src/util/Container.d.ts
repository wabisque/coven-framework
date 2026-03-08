/**
 * @import { ContainerBinding, ContainerBindingFactory } from '#~';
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
    private readonly _tracked;
    /**
     * @template {new (...args: *[]) => *} [TAbstract = *]
     * @template {InstanceType<TAbstract>} [TValue = InstanceType<TAbstract>]
     *
     * @overload
     * @param {TAbstract} abstract
     * @param {boolean} [shared = false]
     * @returns {void}
     *
     * @overload
     * @param {TAbstract} abstract
     * @param {ContainerBindingFactory<this, TValue> | (TAbstract)} concrete
     * @param {boolean} [shared = false]
     * @returns {void}
     *
     * @param {TAbstract} abstract
     * @param  {[shared?: boolean] | [concrete: ContainerBindingFactory<this, TValue> | (TAbstract), shared?: boolean]} args
     * @returns {void}
     */
    bind<TAbstract extends new (...args: any[]) => any = any, TValue extends InstanceType<TAbstract> = InstanceType<TAbstract>>(abstract: TAbstract, shared?: boolean | undefined): void;
    /**
     * @template {new (...args: *[]) => *} [TAbstract = *]
     * @template {InstanceType<TAbstract>} [TValue = InstanceType<TAbstract>]
     *
     * @overload
     * @param {TAbstract} abstract
     * @param {boolean} [shared = false]
     * @returns {void}
     *
     * @overload
     * @param {TAbstract} abstract
     * @param {ContainerBindingFactory<this, TValue> | (TAbstract)} concrete
     * @param {boolean} [shared = false]
     * @returns {void}
     *
     * @param {TAbstract} abstract
     * @param  {[shared?: boolean] | [concrete: ContainerBindingFactory<this, TValue> | (TAbstract), shared?: boolean]} args
     * @returns {void}
     */
    bind<TAbstract extends new (...args: any[]) => any = any, TValue extends InstanceType<TAbstract> = InstanceType<TAbstract>>(abstract: TAbstract, concrete: ContainerBindingFactory<this, TValue> | (TAbstract), shared?: boolean | undefined): void;
    /**
     * @template {new (...args: *[]) => *} [TAbstract = *]
     *
     * @param {TAbstract} abstract
     * @returns {boolean}
     */
    has<TAbstract extends new (...args: any[]) => any = any>(abstract: TAbstract): boolean;
    /**
     * @template {new (...args: *[]) => *} [TAbstract = *]
     * @template {InstanceType<TAbstract>} [TValue = InstanceType<TAbstract>]
     *
     * @param {TAbstract} abstract
     * @param {TValue} instance
     * @returns {void}
     */
    instance<TAbstract extends new (...args: any[]) => any = any, TValue extends InstanceType<TAbstract> = InstanceType<TAbstract>>(abstract: TAbstract, instance: TValue): void;
    /**
     * @template {new (...args: *[]) => *} [TAbstract = *]
     * @template {InstanceType<TAbstract>} [TValue = InstanceType<TAbstract>]
     *
     * @param {TAbstract} abstract
     * @param {Partial<ConstructorParameters<TAbstract>>} args
     * @returns {TValue}
     */
    make<TAbstract extends new (...args: any[]) => any = any, TValue extends InstanceType<TAbstract> = InstanceType<TAbstract>>(abstract: TAbstract, ...args: Partial<ConstructorParameters<TAbstract>>): TValue;
    /**
     * @template {new (...args: *[]) => *} [TAbstract = *]
     * @template {InstanceType<TAbstract>} [TValue = InstanceType<TAbstract>]
     *
     * @param {TAbstract} abstract
     * @param {ContainerBindingFactory<this, TValue> | (TAbstract)} [concrete = abstract]
     * @returns {void}
     */
    singleton<TAbstract extends new (...args: any[]) => any = any, TValue extends InstanceType<TAbstract> = InstanceType<TAbstract>>(abstract: TAbstract, concrete?: ContainerBindingFactory<this, TValue> | (TAbstract)): void;
}
import type { ContainerBindingFactory } from '#~';
//# sourceMappingURL=Container.d.ts.map