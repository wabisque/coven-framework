// Reading and writing data by dot paths, for validation: own keys only, so a prototype is never reached.
import { isUploadedFile } from "#internal/files";

// What a dot path reaches, and whether anything's there (a key, even if its value is null).
export function lookup(data: unknown, path: string): { present: boolean; value: unknown } {
  let value = data;

  for(const key of path.split(".")) {
    if(typeof value != "object" || value === null || !Object.hasOwn(value, key))
      return { present: false, value: undefined };

    value = Reflect.get(value, key);
  }

  // A key whose value is undefined isn't there: JSON has no undefined, and an object made in code means none.
  return { present: value !== undefined, value };
}

// The paths a rule's key stands for in the data: itself, or, with `*`, one for each item or key there at that
// level (`lines.*.amount` is `lines.0.amount`, `lines.1.amount`…). A `*` over nothing stands for nothing.
export function expand(data: unknown, pattern: string): string[] {
  const keys = pattern.split(".");
  const star = keys.indexOf("*");

  if(star == -1)
    return [pattern];

  const head = keys.slice(0, star).join(".");
  const tail = keys.slice(star + 1).join(".");
  const container = head ? lookup(data, head).value : data;

  if(typeof container != "object" || container === null)
    return [];

  return Object.keys(container).flatMap(key => {
    const path = [head, key].filter(Boolean).join(".");

    return tail ? expand(data, `${path}.${tail}`) : [path];
  });
}

// Sets what a dot path reaches in `target`, making on the way an array where the next key is an index and an
// object otherwise.
export function place(target: Record<string, unknown>, path: string, value: unknown) {
  const keys = path.split(".");
  let current: object = target;

  if(keys.includes("__proto__"))
    return;

  keys.forEach((key, index) => {
    const next = keys[index + 1];

    if(next === undefined) {
      Reflect.set(current, key, value);
      return;
    }

    const existing: unknown = Reflect.get(current, key);

    if(typeof existing == "object" && existing !== null && Object.hasOwn(current, key)) {
      current = existing;
      return;
    }

    const made = /^\d+$/.test(next) ? [] : {};

    Reflect.set(current, key, made);
    current = made;
  });
}

// Whether a value is empty, as Laravel's `required` sees it: missing, null, blank text, or an empty array or
// object.
export function isEmpty(value: unknown) {
  if(value === undefined || value === null)
    return true;

  // An uploaded file is a value, whatever keys it has.
  if(isUploadedFile(value))
    return false;

  if(typeof value == "string")
    return value.trim() === "";

  if(Array.isArray(value))
    return value.length == 0;

  return typeof value == "object" && Object.keys(value).length == 0;
}
