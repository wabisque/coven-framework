// What findOrFail() and firstOrFail() throw when there's no such model (H10), as Laravel's
// ModelNotFoundException: answered with a 404 (its `httpStatus`, which the error handler reads) and not
// reported. It names the model and the ids looked for.
export default class ModelNotFoundError extends Error {
  override name = "ModelNotFoundError";
  readonly httpStatus = 404;
  readonly model: string;
  readonly ids: readonly unknown[];

  constructor(model: string, ids: readonly unknown[] = []) {
    super(`No query results for model [${model}]${ids.length ? ` ${ids.map(String).join(", ")}` : ""}.`);
    this.model = model;
    this.ids = ids;
  }
}
