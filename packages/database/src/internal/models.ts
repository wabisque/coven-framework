import { Hash } from "@coven-js/hashing";
import { Str } from "@coven-js/support";
import type Connection from "#database/Connection";
import DatabaseManager from "#database/DatabaseManager";
import type { AnyModel, Cast, CastName, GlobalScopeEntry, ModelEvent, ModelObserver, ModelOptions, ModelTable, UniqueId } from "#models";
import ModelNotFoundError from "#models/ModelNotFoundError";
import ModelQuery from "#models/ModelQuery";
import { databaseApplication } from "#internal/database";

// What Model.table() was told, as the models made from it read it (H10).
export interface ModelDefinition {
  readonly table: string;
  readonly primaryKey: string;
  readonly incrementing: boolean;
  readonly keyType: "int" | "uuid" | "ulid";
  readonly uniqueIds: Readonly<Record<string, UniqueId>>;
  readonly timestamps: boolean;
  readonly casts: Readonly<Record<string, CastName | Cast<unknown>>>;
  readonly hidden: readonly string[];
  readonly appends: readonly string[];
  readonly readOnly: boolean;
  readonly observedBy: readonly (ModelObserver<never> | (new () => ModelObserver<never>))[];
  readonly scopedBy: readonly GlobalScopeEntry[];
  readonly connection: string | null;
}

// A model's own state: its attributes as the database holds them (casts undone), as they were when it was
// read or last saved, what its last save changed, whether its row exists, and its loaded relations.
export interface ModelState {
  attributes: Record<string, unknown>;
  original: Record<string, unknown>;
  changes: Record<string, unknown>;
  exists: boolean;
  wasRecentlyCreated: boolean;
  relations: Map<string, unknown>;
}

const definitions = new WeakMap<object, ModelDefinition>();

export function defineModel(model: object, table: string, options: ModelOptions<ModelTable>) {
  const timestamps = options.timestamps ?? true;

  definitions.set(model, {
    table,
    primaryKey: options.primaryKey ?? "id",
    incrementing: options.incrementing ?? options.keyType === undefined,
    keyType: options.keyType ?? "int",
    uniqueIds: Object.fromEntries(Object.entries(options.uniqueIds ?? {}).filter((entry): entry is [string, UniqueId] => entry[1] !== undefined)),
    timestamps,
    casts: { ...timestamps ? { created_at: "datetime", updated_at: "datetime" } : {}, ...options.casts },
    hidden: options.hidden ?? [],
    appends: options.appends ?? [],
    readOnly: options.readOnly ?? false,
    observedBy: options.observedBy ?? [],
    scopedBy: options.scopedBy ?? [],
    connection: options.connection ?? null,
  });
}

// A model class's definition: its own, or the class's it extends, back to the one Model.table() made.
export function definitionOf(model: unknown): ModelDefinition {
  for(let current = model; typeof current == "function"; current = Object.getPrototypeOf(current)) {
    const definition = definitions.get(current);

    if(definition)
      return definition;
  }

  throw new Error(`${typeof model == "function" ? model.name : String(model)} isn't a model: extend Model.table("…").`);
}

// Says no to a write of a read-only model (H57): one over a view, say.
export function assertWritable(model: unknown, action: string) {
  if(definitionOf(model).readOnly)
    throw new Error(`${typeof model == "function" ? model.name : "This model"} is read-only: it can't be ${action}.`);
}

// The connection a model's queries run on.
export function connectionOf(definition: ModelDefinition): Connection {
  return databaseApplication().make(DatabaseManager).connection(definition.connection ?? undefined);
}

// Calls a model class's static booted() once, before its first instance or query, as Laravel's does: where it
// registers its events.
const booted = new WeakSet<object>();

export function bootModel(model: object) {
  if(booted.has(model))
    return;

  booted.add(model);

  const definition = definitionOf(model);

  for(const observer of definition.observedBy)
    observeModel(model, observer);

  for(const scope of definition.scopedBy) {
    if(isConstructor(scope))
      addGlobalScope(model, scope, new scope());
    else
      addGlobalScope(model, scope.constructor, scope);
  }

  const hook: unknown = Reflect.get(model, "booted");

  if(typeof hook == "function")
    Reflect.apply(hook, model, []);
}

export function isConstructor<TValue extends object>(value: TValue | (new () => TValue)): value is new () => TValue {
  return typeof value == "function";
}

// ---------- Global scopes, and the empty model local scopes are called on (H55) ----------

// A scope with its model's types erased, as the registry holds it: an object with `apply()`, or a function of the query.
type ScopeLike = { apply(query: never, model: never): unknown } | ((query: never) => unknown);

interface RegisteredScope {
  readonly id: string | object;
  readonly scope: ScopeLike;
}

const globalScopes = new WeakMap<object, readonly RegisteredScope[]>();

// Adds a global scope to a model class, in place of one of the same id (its class, or the name it was added under).
export function addGlobalScope(model: object, id: string | object, scope: ScopeLike) {
  globalScopes.set(model, [...(globalScopes.get(model) ?? []).filter((each) => each.id !== id), { id, scope }]);
}

export function globalScopesOf(model: object): readonly RegisteredScope[] {
  return globalScopes.get(model) ?? [];
}

// Applies a registered scope to a query.
export function applyScope(registered: RegisteredScope, query: object, model: object) {
  if(typeof registered.scope == "function")
    Reflect.apply(registered.scope, undefined, [query]);
  else
    Reflect.apply(registered.scope.apply, registered.scope, [query, model]);
}

const scopeTargets = new WeakMap<object, object>();

// An empty model of a class, which its `scope…` methods are called on, as Laravel's are on `$this->model`.
export function scopeTargetOf(model: new () => object): object {
  const found = scopeTargets.get(model);

  if(found)
    return found;

  const made = new model();

  scopeTargets.set(model, made);

  return made;
}

// Registers each of an observer's methods named for an event: an object, or a class, made once.
export function observeModel(model: object, observer: ModelObserver<never> | (new () => ModelObserver<never>)) {
  const made = typeof observer == "function" ? new observer() : observer;

  for(const event of MODEL_EVENTS) {
    const method = made[event];

    if(method)
      listen(model, event, (each) => typeof model == "function" && each instanceof model ? Reflect.apply(method, made, [each]) : undefined);
  }
}

// ---------- State, and the Proxy that gives a model its attributes as properties ----------

const states = new WeakMap<object, ModelState>();

export function modelState(model: object): ModelState {
  const state = states.get(model);

  if(!state)
    throw new Error("This model wasn't made by its class's constructor.");

  return state;
}

// A loaded relation is read by its name; a model's members are its own; a relation it declares but hasn't
// loaded is an error, rather than a query no one waits for (Laravel's preventLazyLoading); any other name is an
// attribute, read and written through its cast.
const handler: ProxyHandler<object> = {
  get(target, key, receiver) {
    if(typeof key == "symbol")
      return Reflect.get(target, key, receiver);

    const relations = modelState(target).relations;

    if(relations.has(key))
      return relations.get(key);

    if(key in target)
      return Reflect.get(target, key, receiver);

    if(declaresRelation(target, key))
      throw new Error(`${target.constructor.name}'s relation "${key}" isn't loaded: load it with ${target.constructor.name}.with("${key}") or load("${key}").`);

    return readAttribute(target, key);
  },
  set(target, key, value, receiver) {
    if(typeof key == "symbol" || key in target)
      return Reflect.set(target, key, value, receiver);

    writeAttribute(target, key, value);

    return true;
  },
  has(target, key) {
    return key in target || typeof key == "string" && (key in modelState(target).attributes || modelState(target).relations.has(key));
  },
  ownKeys(target) {
    return [...new Set([...Reflect.ownKeys(target), ...Object.keys(modelState(target).attributes)])];
  },
  getOwnPropertyDescriptor(target, key) {
    const own = Reflect.getOwnPropertyDescriptor(target, key);

    if(own || typeof key == "symbol" || !(key in modelState(target).attributes))
      return own;

    return { value: readAttribute(target, key), writable: true, enumerable: true, configurable: true };
  },
};

// Makes a model's Proxy, with an empty state, and boots its class.
export function proxyModel<TModel extends object>(target: TModel): TModel {
  definitionOf(target.constructor);
  bootModel(target.constructor);

  const proxy = new Proxy<TModel>(target, handler);
  const state: ModelState = { attributes: {}, original: {}, changes: {}, exists: false, wasRecentlyCreated: false, relations: new Map() };

  states.set(target, state);
  states.set(proxy, state);

  return proxy;
}

// Makes a model of a row the database gave.
export function hydrate<TModel extends object>(model: new () => TModel, row: Readonly<Record<string, unknown>>): TModel {
  const made = new model();
  const state = modelState(made);

  state.attributes = { ...row };
  state.original = { ...row };
  state.exists = true;

  return made;
}

// Whether the model declares a relation of the name, in its `relations`.
function declaresRelation(target: object, key: string) {
  const relations: unknown = Reflect.get(target, "relations");

  return typeof relations == "object" && relations !== null && Object.hasOwn(relations, key);
}

// Sets a loaded relation on a model.
export function setRelation(model: object, name: string, value: unknown) {
  modelState(model).relations.set(name, value);
}

export function readAttribute(model: object, key: string): unknown {
  const raw = modelState(model).attributes[key];

  return castGet(definitionOf(model.constructor), key, raw);
}

export function writeAttribute(model: object, key: string, value: unknown) {
  modelState(model).attributes[key] = castSet(definitionOf(model.constructor), key, value);
}

// ---------- Casts ----------

function castGet(definition: ModelDefinition, key: string, raw: unknown): unknown {
  const cast = definition.casts[key];

  if(cast === undefined)
    return raw;

  if(typeof cast == "object")
    return cast.get(raw);

  if(raw === null || raw === undefined)
    return raw;

  switch(cast) {
    case "boolean": return typeof raw == "string" ? raw !== "" && raw !== "0" : Boolean(raw);
    case "integer": return Math.trunc(Number(raw));
    case "float": return Number(raw);
    case "string": return String(raw);
    case "date": return raw instanceof Date ? raw : new Date(`${String(raw).slice(0, 10)}T00:00:00Z`);
    case "datetime": return raw instanceof Date ? raw : parseDateTime(String(raw));
    case "json": return typeof raw == "string" ? JSON.parse(raw) : raw;
    case "hashed": return String(raw);
  }
}

function castSet(definition: ModelDefinition, key: string, value: unknown): unknown {
  const cast = definition.casts[key];

  if(cast === undefined)
    return value;

  if(typeof cast == "object")
    return cast.set(value);

  if(value === null || value === undefined)
    return value;

  switch(cast) {
    case "boolean": return value ? 1 : 0;
    case "integer": return Math.trunc(Number(value));
    case "float": return Number(value);
    case "string": return String(value);
    case "date": return value instanceof Date ? value.toISOString().slice(0, 10) : value;
    case "datetime": return value instanceof Date ? dateTimeString(value) : value;
    case "json": return JSON.stringify(value);
    case "hashed": return value;
  }
}

// The `hashed` casts' work, as a model is saved (H50): what's set as plain text is hashed; what's already a hash (read from the row, or hashed before) is left, so
// saving twice doesn't hash a hash. Only what changed, on an update.
async function hashPending(model: AnyModel, only: readonly string[] | null) {
  const definition = definitionOf(model.constructor);
  const state = modelState(model);

  for(const [key, cast] of Object.entries(definition.casts))
    if(cast == "hashed" && (only === null || only.includes(key))) {
      const value = state.attributes[key];

      if(typeof value == "string" && !Hash.isHashed(value))
        state.attributes[key] = await Hash.make(value);
    }
}

// A DATETIME's text, which sessions hold in UTC (H9): `2026-11-21 09:30:00`, or with an ISO offset.
function parseDateTime(text: string) {
  return /[zZ]|[+-]\d\d:?\d\d$/.test(text) ? new Date(text) : new Date(`${text.replace(" ", "T")}Z`);
}

// A date as a DATETIME's text, in UTC, its milliseconds only when it has some.
export function dateTimeString(date: Date) {
  const text = date.toISOString().replace("T", " ").replace("Z", "");

  return text.endsWith(".000") ? text.slice(0, -4) : text;
}

// The time now as a timestamp column holds it: in UTC, to the second, as Laravel's are (a column without
// fractions would round them).
export function freshTimestamp() {
  return dateTimeString(new Date(Math.floor(Date.now() / 1000) * 1000));
}

// Whether two values the database holds are the same, as a dirty check reads them: the same value, the same
// number, or the same JSON.
export function sameRaw(a: unknown, b: unknown) {
  if(a === b)
    return true;

  if(a === null || b === null || a === undefined || b === undefined)
    return false;

  if(typeof a != "object" && typeof b != "object" && a !== "" && b !== "" && Number(a) == Number(b) && !Number.isNaN(Number(a)))
    return true;

  return jsonOf(a) === jsonOf(b);
}

function jsonOf(value: unknown) {
  if(typeof value == "string") {
    try {
      return JSON.stringify(JSON.parse(value));
    } catch {
      return value;
    }
  }

  return value instanceof Date ? dateTimeString(value) : JSON.stringify(value);
}

// The attributes that differ from what was read or last saved.
export function dirtyOf(state: ModelState): Record<string, unknown> {
  return Object.fromEntries(Object.entries(state.attributes).filter(([key, value]) => !(key in state.original) || !sameRaw(value, state.original[key])));
}

// ---------- Events ----------

const listeners = new WeakMap<object, Map<ModelEvent, ((model: object) => unknown)[]>>();

export function listen(model: object, event: ModelEvent, listener: (model: object) => unknown) {
  const events = listeners.get(model) ?? new Map<ModelEvent, ((model: object) => unknown)[]>();

  events.set(event, [...events.get(event) ?? [], listener]);
  listeners.set(model, events);
}

// Runs the listeners for a model's event, in the order they were registered, each awaited; false when one of an
// `-ing` event's gives back false.
export async function fire(model: AnyModel, event: ModelEvent): Promise<boolean> {
  for(const listener of listeners.get(model.constructor)?.get(event) ?? []) {
    if(await listener(model) === false && event.endsWith("ing"))
      return false;
  }

  return true;
}

export const MODEL_EVENTS: readonly ModelEvent[] = ["creating", "created", "updating", "updated", "saving", "saved", "deleting", "deleted"];

// ---------- Writing ----------

// Inserts a new model's row, after `creating`, with its timestamps; its key from the database, when it makes
// it. False when a listener stopped it.
export async function insertModel(model: AnyModel): Promise<boolean> {
  assertWritable(model.constructor, "saved");

  const definition = definitionOf(model.constructor);
  const state = modelState(model);

  if(!await fire(model, "creating"))
    return false;

  await hashPending(model, null);

  if(definition.timestamps) {
    const now = freshTimestamp();

    state.attributes["updated_at"] ??= now;
    state.attributes["created_at"] ??= now;
  }

  // A UUID or ULID key is made here, by the model, so it's known before the row is (H37).
  if(definition.keyType != "int" && (state.attributes[definition.primaryKey] ?? null) === null)
    state.attributes[definition.primaryKey] = definition.keyType == "uuid" ? Str.orderedUuid() : Str.ulid();

  // So are the other columns the model says are unique ids (Laravel's uniqueIds()).
  for(const [column, kind] of Object.entries(definition.uniqueIds))
    if((state.attributes[column] ?? null) === null)
      state.attributes[column] = typeof kind == "function" ? kind() : kind == "uuid" ? Str.orderedUuid() : Str.ulid();

  const values = Object.fromEntries(Object.entries(state.attributes).filter(([, value]) => value !== undefined));
  const query = connectionOf(definition).table(definition.table);

  if(definition.incrementing && (state.attributes[definition.primaryKey] ?? null) === null)
    state.attributes[definition.primaryKey] = await query.insertGetId(values);
  else
    await query.insert(values);

  state.exists = true;
  state.wasRecentlyCreated = true;
  await fire(model, "created");

  return true;
}

// Updates a model's row with what's changed, after `updating`, `updated_at` with it; nothing when nothing has.
// False when a listener stopped it.
export async function updateModel(model: AnyModel): Promise<boolean> {
  assertWritable(model.constructor, "saved");

  const definition = definitionOf(model.constructor);
  const state = modelState(model);

  if(!Object.keys(dirtyOf(state)).length)
    return true;

  if(!await fire(model, "updating"))
    return false;

  await hashPending(model, Object.keys(dirtyOf(state)));

  if(definition.timestamps && !("updated_at" in dirtyOf(state)))
    state.attributes["updated_at"] = freshTimestamp();

  const dirty = dirtyOf(state);

  await keyQuery(model).update(dirty);
  state.changes = dirty;
  await fire(model, "updated");

  return true;
}

// A query for a model's own row, by its key as it was read.
export function keyQuery(model: AnyModel) {
  const definition = definitionOf(model.constructor);
  const state = modelState(model);
  const key = state.original[definition.primaryKey] ?? state.attributes[definition.primaryKey];

  if(key === undefined || key === null)
    throw new ModelNotFoundError(model.constructor.name);

  return connectionOf(definition).table(definition.table).where(definition.primaryKey, key);
}

// Whether a value is a model query: what with() gives back.
export function isModelQuery(value: unknown): value is ModelQuery<AnyModel> {
  return value instanceof ModelQuery;
}

// Whether a loaded relation's value has a toJSON() of its own: a model, or a collection's array.
export function isSerialisable(value: unknown): value is { toJSON(): unknown } {
  return typeof value == "object" && value !== null && "toJSON" in value && typeof value.toJSON == "function";
}

// Whether a value is what an attribute's type says it is, which it is: the attribute was read through the cast
// its type comes from.
export function isAttributeValue<TValue>(_value: unknown): _value is TValue {
  return true;
}

// Whether the class Model.table() made is the class its type says, which it is: its instances are given
// their attributes as properties by the Proxy Model's constructor gives back.
export function isModelClass<TClass>(value: unknown): value is TClass {
  return typeof value == "function";
}

export declare const modelTypes: unique symbol;
