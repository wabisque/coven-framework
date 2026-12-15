import { Collection } from "@coven-js/collections";
import type { AnyModel, ModelConstructor } from "#models";
import ModelQuery from "#models/ModelQuery";
import type { CompiledQuery } from "#query";
import type { RelationDefinition } from "#relations";
import { compileAggregate, compileSelect } from "#internal/grammar";
import type { ModelDefinition } from "#internal/models";
import { connectionOf, definitionOf, isModelClass, modelState, setRelation } from "#internal/models";
import type { QueryState } from "#internal/query";
import { emptyState } from "#internal/query";

// A relation with its keys worked out (H10): Laravel's defaults where its definition gave none.
export type ResolvedRelation =
  | { readonly kind: "belongsTo"; readonly name: string; readonly related: ModelConstructor<AnyModel>; readonly parent: ModelDefinition; readonly table: string; readonly foreignKey: string; readonly ownerKey: string }
  | { readonly kind: "hasOne" | "hasMany"; readonly name: string; readonly related: ModelConstructor<AnyModel>; readonly parent: ModelDefinition; readonly table: string; readonly foreignKey: string; readonly localKey: string }
  | { readonly kind: "belongsToMany"; readonly name: string; readonly related: ModelConstructor<AnyModel>; readonly parent: ModelDefinition; readonly table: string; readonly pivot: PivotSettings };

// A belongs-to-many's pivot: its table, its keys, the parent's and related model's keys it holds, its own
// columns, and whether its timestamps are set.
export interface PivotSettings {
  readonly table: string;
  readonly foreignPivotKey: string;
  readonly relatedPivotKey: string;
  readonly parentKey: string;
  readonly relatedKey: string;
  readonly columns: readonly string[];
  readonly timestamps: boolean;
  // The model over the pivot table, when a relation says `using` (H76): its `pivot`s are its instances, and the pivot is written through it.
  readonly using: ModelConstructor<AnyModel> | null;
}

// A relation to load, and what to constrain its query with.
export interface EagerLoad {
  readonly path: string;
  readonly constraint: Constraint | null;
}

// A callback given a relation's query; typed where it's taken, called here as any function is.
export type Constraint = (...args: never[]) => unknown;

export function isConstraint(value: unknown): value is Constraint {
  return typeof value == "function";
}

// The relations a model declares, each checked to be one belongsTo() and the rest made.
export function relationsOfModel(model: object): Readonly<Record<string, RelationDefinition>> {
  const declared: unknown = Reflect.get(model, "relations");
  const relations: Record<string, RelationDefinition> = {};

  if(typeof declared != "object" || declared === null)
    return relations;

  for(const [name, value] of Object.entries(declared)) {
    if(isRelationDefinition(value))
      relations[name] = value;
  }

  return relations;
}

function isRelationDefinition(value: unknown): value is RelationDefinition {
  return typeof value == "object" && value !== null && "kind" in value && "related" in value && typeof value.related == "function"
    && ["belongsTo", "hasOne", "hasMany", "belongsToMany"].includes(String(value.kind));
}

// A model class's relations, read from an instance made once to read them (they're declared on instances, so
// TypeScript types them on its models).
const probed = new WeakMap<object, Readonly<Record<string, RelationDefinition>>>();

export function relationsOfClass(model: ModelConstructor<AnyModel>) {
  const known = probed.get(model);

  if(known)
    return known;

  const relations = relationsOfModel(new model());

  probed.set(model, relations);

  return relations;
}

// A model class's relation, its keys worked out; an error when it has none of the name.
export function resolveRelation(model: ModelConstructor<AnyModel>, name: string): ResolvedRelation {
  const definition = relationsOfClass(model)[name];

  if(!definition)
    throw new Error(`${model.name} has no relation "${name}"; it has ${Object.keys(relationsOfClass(model)).join(", ") || "none"}.`);

  const parent = definitionOf(model);
  const related = definition.related();

  if(!isModelClass<ModelConstructor<AnyModel>>(related))
    throw new Error(`${model.name}'s relation "${name}" isn't to a model.`);

  const relatedDefinition = definitionOf(related);

  switch(definition.kind) {
    case "belongsTo":
      return {
        kind: "belongsTo",
        name,
        related,
        parent,
        table: relatedDefinition.table,
        foreignKey: definition.foreignKey ?? `${snake(name)}_${relatedDefinition.primaryKey}`,
        ownerKey: definition.ownerKey ?? relatedDefinition.primaryKey,
      };
    case "hasOne":
    case "hasMany":
      return {
        kind: definition.kind,
        name,
        related,
        parent,
        table: relatedDefinition.table,
        foreignKey: definition.foreignKey ?? `${snake(model.name)}_${parent.primaryKey}`,
        localKey: definition.localKey ?? parent.primaryKey,
      };
    case "belongsToMany": {
      const using = definition.using?.() ?? null;
      const usingDefinition = using ? definitionOf(using) : null;

      return {
        kind: "belongsToMany",
        name,
        related,
        parent,
        table: relatedDefinition.table,
        pivot: {
          table: definition.table ?? usingDefinition?.table ?? [snake(model.name), snake(related.name)].sort().join("_"),
          foreignPivotKey: definition.foreignPivotKey ?? `${snake(model.name)}_${parent.primaryKey}`,
          relatedPivotKey: definition.relatedPivotKey ?? `${snake(related.name)}_${relatedDefinition.primaryKey}`,
          parentKey: definition.parentKey ?? parent.primaryKey,
          relatedKey: definition.relatedKey ?? relatedDefinition.primaryKey,
          columns: [...definition.pivot, ...usingDefinition ? [usingDefinition.primaryKey] : []],
          timestamps: usingDefinition ? usingDefinition.timestamps : definition.timestamps,
          using,
        },
      };
    }
  }

  throw new Error(`${model.name}'s relation "${name}" is of no kind there is.`);
}

// A class's name in snake case, as Laravel's keys are made of it: `InvoiceLine` → `invoice_line`.
export function snake(name: string) {
  return name.replace(/([a-z\d])([A-Z])/g, "$1_$2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2").toLowerCase();
}

// A belongs-to-many's query of related models: joined to the pivot, its columns read too.
export function pivotState(relation: Extract<ResolvedRelation, { kind: "belongsToMany" }>, alias = relation.table): QueryState {
  const pivot = relation.pivot;
  const state = emptyState(alias == relation.table ? relation.table : `${relation.table} as ${alias}`);

  state.joins.push({ type: "inner", table: pivot.table, on: { first: `${pivot.table}.${pivot.relatedPivotKey}`, operator: "=", second: `${alias}.${pivot.relatedKey}` } });

  return state;
}

// The columns a belongs-to-many selects: the related model's, and the pivot's as `coven_pivot_…`.
export function pivotColumns(relation: Extract<ResolvedRelation, { kind: "belongsToMany" }>) {
  const pivot = relation.pivot;
  const columns = [...new Set([pivot.foreignPivotKey, pivot.relatedPivotKey, ...pivot.columns, ...pivot.timestamps ? ["created_at", "updated_at"] : []])];

  return [`${relation.table}.*`, ...columns.map((column) => `${pivot.table}.${column} as coven_pivot_${column}`)];
}

// ---------- Eager loading ----------

// Loads the relations onto the models — each relation in one query for them all, then what's loaded after
// it onto what it loaded — as Laravel's with() does.
export async function eagerLoad(models: readonly AnyModel[], loads: readonly EagerLoad[]): Promise<void> {
  const [first] = models;

  if(!first || !loads.length)
    return;

  const parent = first.constructor;

  if(!isModelClass<ModelConstructor<AnyModel>>(parent))
    return;

  const groups = new Map<string, { constraint: Constraint | null; tails: EagerLoad[] }>();

  for(const load of loads) {
    const [head = "", ...rest] = load.path.split(".");
    const group = groups.get(head) ?? { constraint: null, tails: [] };

    if(rest.length)
      group.tails.push({ path: rest.join("."), constraint: load.constraint });
    else
      group.constraint = load.constraint ?? group.constraint;

    groups.set(head, group);
  }

  for(const [name, group] of groups) {
    const relation = resolveRelation(parent, name);
    const related = await loadRelation(relation, models, group.constraint);

    await eagerLoad(related, group.tails);
  }
}

async function loadRelation(relation: ResolvedRelation, models: readonly AnyModel[], constraint: Constraint | null): Promise<AnyModel[]> {
  const raw = (model: AnyModel, key: string) => modelState(model).attributes[key];
  const keyOf = (value: unknown) => String(value);
  const connection = connectionOf(definitionOf(relation.related));

  if(relation.kind == "belongsTo") {
    const keys = unique(models.map((model) => raw(model, relation.foreignKey)));
    const found = keys.length ? await run(new ModelQuery(connection, inState(relation.table, `${relation.table}.${relation.ownerKey}`, keys), relation.related), constraint) : [];
    const byKey = new Map(found.map((model) => [keyOf(raw(model, relation.ownerKey)), model]));

    for(const model of models)
      setRelation(model, relation.name, byKey.get(keyOf(raw(model, relation.foreignKey))) ?? null);

    return found;
  }

  if(relation.kind == "belongsToMany") {
    const pivot = relation.pivot;
    const keys = unique(models.map((model) => raw(model, pivot.parentKey)));
    const state = pivotState(relation);

    state.columns = pivotColumns(relation);
    state.wheres.push({ type: "in", boolean: "and", column: `${pivot.table}.${pivot.foreignPivotKey}`, values: keys, not: false });

    const found = keys.length ? await run(new ModelQuery(connection, state, relation.related, { pivot: pivot.using ?? true }), constraint) : [];
    const groups = Collection.make(found).groupBy((model) => keyOf(pivotOf(model)[pivot.foreignPivotKey]));

    for(const model of models)
      setRelation(model, relation.name, groups.get(keyOf(raw(model, pivot.parentKey))) ?? new Collection<AnyModel>());

    return found;
  }

  const keys = unique(models.map((model) => raw(model, relation.localKey)));
  const found = keys.length ? await run(new ModelQuery(connection, inState(relation.table, `${relation.table}.${relation.foreignKey}`, keys), relation.related), constraint) : [];
  const groups = Collection.make(found).groupBy((model) => keyOf(raw(model, relation.foreignKey)));

  for(const model of models) {
    const group = groups.get(keyOf(raw(model, relation.localKey))) ?? new Collection<AnyModel>();

    setRelation(model, relation.name, relation.kind == "hasOne" ? group.first() : group);
  }

  return found;
}

function inState(table: string, column: string, keys: readonly unknown[]): QueryState {
  const state = emptyState(table);

  state.wheres.push({ type: "in", boolean: "and", column, values: keys, not: false });

  return state;
}

async function run(query: ModelQuery<AnyModel>, constraint: Constraint | null): Promise<AnyModel[]> {
  if(constraint)
    Reflect.apply(constraint, undefined, [query]);

  return [...await query.get()];
}

function unique(values: readonly unknown[]) {
  return [...new Set(values.filter((value) => value !== null && value !== undefined))];
}

// A related model's pivot, as a belongs-to-many read it.
export function pivotOf(model: AnyModel): Readonly<Record<string, unknown>> {
  const pivot = modelState(model).relations.get("pivot");

  return typeof pivot == "object" && pivot !== null ? Object.fromEntries(Object.entries(pivot)) : {};
}

// ---------- Querying by relations ----------

// The subquery has(), whereHas() and withCount() use: the relation's rows for the outer query's row —
// existing, or counted — the callback constraining it. A relation to its own table is aliased inside, as
// Laravel's is.
export function relationSubquery(model: ModelConstructor<AnyModel>, name: string, constraint: Constraint | null, count: boolean): CompiledQuery {
  const relation = resolveRelation(model, name);
  const outer = relation.parent.table;
  const alias = relation.table == outer ? "coven_related" : relation.table;
  let state: QueryState;

  if(relation.kind == "belongsToMany") {
    state = pivotState(relation, alias);
    state.wheres.push({ type: "column", boolean: "and", first: `${relation.pivot.table}.${relation.pivot.foreignPivotKey}`, operator: "=", second: `${outer}.${relation.pivot.parentKey}` });
  } else {
    state = emptyState(alias == relation.table ? relation.table : `${relation.table} as ${alias}`);

    if(relation.kind == "belongsTo")
      state.wheres.push({ type: "column", boolean: "and", first: `${alias}.${relation.ownerKey}`, operator: "=", second: `${outer}.${relation.foreignKey}` });
    else
      state.wheres.push({ type: "column", boolean: "and", first: `${alias}.${relation.foreignKey}`, operator: "=", second: `${outer}.${relation.localKey}` });
  }

  const query = new ModelQuery(connectionOf(definitionOf(relation.related)), state, relation.related);

  if(constraint)
    Reflect.apply(constraint, undefined, [query]);

  const scoped = query.scopedState();

  return count ? compileAggregate(scoped, "count", null) : compileSelect(scoped);
}

// Whether attach() and the like were given a list, rather than one key or model.
export function isKeyList<TKey>(ids: TKey | readonly TKey[] | Readonly<Record<string, unknown>>): ids is readonly TKey[] {
  return Array.isArray(ids);
}

// A key sync() was given as an object's key: a number when it's digits.
export function keyOfText(key: string): string | number {
  return /^\d+$/.test(key) && Number.isSafeInteger(Number(key)) ? Number(key) : key;
}

export function presentKeys(keys: readonly unknown[]): {}[] {
  return keys.filter((key): key is {} => key !== null && key !== undefined);
}
