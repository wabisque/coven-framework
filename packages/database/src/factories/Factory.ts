import { Collection } from "@coven-js/collections";
import type { FactoryDefinition, FactoryState, Many, ModelFactoryClass } from "#factories";
import type { AnyModel, ModelConstructor } from "#models";
import { counters, isFactoryClass, isMade, isMany } from "#internal/factories";
import { writeAttribute } from "#internal/models";
import { isCopyOf, recordOf } from "#internal/query";

// A model factory (H14), as Laravel's: what a test or seeder makes models with —
//
//   export default class UserFactory extends Factory.for(User) {
//     definition() {
//       return { name: "Ama Mensah", email: `user${this.index}@ledger.test`, password };
//     }
//
//     unverified() {
//       return this.state({ email_verified_at: null });
//     }
//   }
//
//   const ama = await UserFactory.new().unverified().create({ name: "Ama" });
//   const users = await UserFactory.new().count(3).create();   // a Collection
//
// — definition() typed by what the model's create() takes, so a column it can't leave out is a type error. A
// factory isn't changed by state() and the rest; each gives a new one, as Laravel's do.
export default abstract class Factory<TModel extends AnyModel> {
  private readonly model: ModelConstructor<TModel>;
  private states: readonly FactoryState<TModel>[] = [];
  private sequences: readonly (readonly FactoryState<TModel>[])[] = [];
  private amount: number | null = null;
  private afterMakingCallbacks: readonly ((model: TModel) => unknown)[] = [];
  private afterCreatingCallbacks: readonly ((model: TModel) => unknown)[] = [];
  private made = 0;

  constructor(model: ModelConstructor<TModel>) {
    this.model = model;
  }

  // The class to extend for a model's factory.
  static for<TModel extends AnyModel>(model: ModelConstructor<TModel>): ModelFactoryClass<TModel> {
    abstract class ModelFactoryOf extends Factory<TModel> {
      constructor() {
        super(model);
      }
    }

    const made: unknown = ModelFactoryOf;

    if(!isFactoryClass<ModelFactoryClass<TModel>>(made))
      throw new Error("A factory class wasn't made.");

    return made;
  }

  // A new factory of the class: `UserFactory.new()`.
  static new<TFactory>(this: new () => TFactory): TFactory {
    return new this();
  }

  // The model's attributes, before any state; what create() takes, by type.
  abstract definition(): FactoryDefinition<TModel>;

  // The number of the model being made, counting from 1 across the factory's class, for values that must be
  // unique (`user${this.index}@ledger.test`).
  protected get index(): number {
    return counters.get(this.constructor) ?? 0;
  }

  // Makes this many models: make() and create() give a collection.
  count(amount: number): Many<this, TModel> {
    if(!Number.isInteger(amount) || amount < 0)
      throw new RangeError(`A factory makes a whole number of models from 0; it was asked for ${amount}.`);

    const copy = this.copy({ amount });

    if(!isMany<this, TModel>(copy))
      throw new Error("A factory couldn't be copied.");

    return copy;
  }

  // Attributes over the definition's — or a function of the attributes so far — for each model it makes.
  state(state: FactoryState<TModel>): this {
    return this.copy({ states: [...this.states, state] });
  }

  // States taken in turn, one for each model it makes, as Laravel's Sequence.
  sequence(...states: FactoryState<TModel>[]): this {
    return this.copy({ sequences: [...this.sequences, states] });
  }

  afterMaking(callback: (model: TModel) => unknown): this {
    return this.copy({ afterMakingCallbacks: [...this.afterMakingCallbacks, callback] });
  }

  afterCreating(callback: (model: TModel) => unknown): this {
    return this.copy({ afterCreatingCallbacks: [...this.afterCreatingCallbacks, callback] });
  }

  // The model — or, after count(), the models — made, not saved.
  make(attributes?: FactoryState<TModel>): TModel {
    return this.result(this.makeAll(attributes));
  }

  // The model — or, after count(), the models — made and saved, each with its events.
  async create(attributes?: FactoryState<TModel>): Promise<TModel> {
    const models = this.makeAll(attributes);

    for(const model of models) {
      await model.save();

      for(const callback of this.afterCreatingCallbacks)
        await callback(model);
    }

    return this.result(models);
  }

  // ---------- Within ----------

  private makeAll(attributes: FactoryState<TModel> | undefined): TModel[] {
    const models: TModel[] = [];

    for(let made = 0; made < (this.amount ?? 1); made++) {
      counters.set(this.constructor, this.index + 1);

      let values: Readonly<Record<string, unknown>> = recordOf(this.definition());

      for(const state of [...this.states, ...this.sequences.map((states) => states[this.made % states.length]), attributes]) {
        const applied: unknown = typeof state == "function" ? Reflect.apply(state, undefined, [values]) : state;

        if(typeof applied == "object" && applied !== null)
          values = { ...values, ...recordOf(applied) };
      }

      this.made++;

      const model = new this.model();

      for(const [key, value] of Object.entries(values)) {
        if(value !== undefined)
          writeAttribute(model, key, value);
      }

      for(const callback of this.afterMakingCallbacks)
        callback(model);

      models.push(model);
    }

    return models;
  }

  // One model, or — after count() — a collection of them, as Many's make() and create() say.
  private result(models: TModel[]): TModel {
    const result: unknown = this.amount === null ? models[0] : Collection.make(models);

    if(!isMade<TModel>(result))
      throw new Error("A factory made no model.");

    return result;
  }

  private copy(changes: Readonly<Record<string, unknown>>): this {
    const copy: unknown = Object.assign(Object.create(Object.getPrototypeOf(this)), this, changes);

    if(!isCopyOf(copy, this))
      throw new Error("A factory couldn't be copied.");

    return copy;
  }
}

