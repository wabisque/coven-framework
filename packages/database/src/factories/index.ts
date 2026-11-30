import type { Collection } from "@coven-js/collections";
import type Factory from "#factories/Factory";
import type { AnyModel, CreateOfModel, FillOfModel } from "#models";

export { default as Factory } from "#factories/Factory";

// What a factory's definition() gives: what the model's create() takes.
export type FactoryDefinition<TModel> = CreateOfModel<TModel>;

// What state(), make() and create() take: any of the model's attributes, or a function of what's there so far.
export type FactoryState<TModel> = FillOfModel<TModel> | ((attributes: FillOfModel<TModel>) => FillOfModel<TModel>);

// The class Factory.for() gives, to extend: a factory of the model, definition() still to write.
export interface ModelFactory<TModel extends AnyModel> extends Factory<TModel> {}

export type ModelFactoryClass<TModel extends AnyModel> = (abstract new () => ModelFactory<TModel>) & Pick<typeof Factory, "new">;

// What count() gives: the factory, its make() and create() giving collections.
export type Many<TFactory, TModel> = ManyMethods<TModel> & TFactory;

interface ManyMethods<TModel> {
  make(attributes?: FactoryState<TModel>): Collection<TModel>;
  create(attributes?: FactoryState<TModel>): Promise<Collection<TModel>>;
}
