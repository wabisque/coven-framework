import { isDeepStrictEqual } from "node:util";

// What a dot path reaches in JSON (`errors.email.0`): own keys only, and whether anything's there.
// A Set-Cookie header's cookie: its name, its value (decoded), and whether it tells the browser to remove it
// (kept for no time, or until a time gone by).
export interface SetCookie {
  name: string;
  value: string;
  expired: boolean;
}

export function parseSetCookie(header: string): SetCookie | null {
  const [pair = "", ...attributes] = header.split(";");
  const separator = pair.indexOf("=");

  if(separator < 1)
    return null;

  let expired = false;

  for(const attribute of attributes) {
    const [key = "", value = ""] = attribute.split("=").map(part => part.trim());

    if(key.toLowerCase() == "max-age" && Number(value) <= 0)
      expired = true;

    if(key.toLowerCase() == "expires" && Date.parse(value) <= Date.now())
      expired = true;
  }

  return { name: pair.slice(0, separator).trim(), value: decoded(pair.slice(separator + 1).trim()), expired };
}

function decoded(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function jsonAt(data: unknown, path: string): { present: boolean; value: unknown } {
  let value = data;

  for(const key of path === "" ? [] : path.split(".")) {
    if(typeof value != "object" || value === null || !Object.hasOwn(value, key))
      return { present: false, value: undefined };

    value = Reflect.get(value, key);
  }

  return { present: true, value };
}

// Whether `actual` holds `expected`, as Laravel's assertJson() sees it: an object's keys (those expected, with
// what they hold), an array's items, one for one, and anything else as itself.
export function containsJson(actual: unknown, expected: unknown): boolean {
  if(Array.isArray(expected))
    return Array.isArray(actual) && actual.length == expected.length && expected.every((item, index) => containsJson(actual[index], item));

  if(typeof expected == "object" && expected !== null)
    return typeof actual == "object" && actual !== null && !Array.isArray(actual)
      && Object.entries(expected).every(([key, value]) => Object.hasOwn(actual, key) && containsJson(Reflect.get(actual, key), value));

  return isDeepStrictEqual(actual, expected);
}

// The first place JSON doesn't have the structure asked for, or null.
export function missingStructure(data: unknown, structure: unknown, path = ""): string | null {
  const at = (key: string) => path ? `${path}.${key}` : key;

  if(Array.isArray(structure)) {
    for(const entry of structure) {
      if(typeof entry == "string") {
        if(typeof data != "object" || data === null || !Object.hasOwn(data, entry))
          return at(entry);
      } else {
        const missing = missingStructure(data, entry, path);

        if(missing !== null)
          return missing;
      }
    }

    return null;
  }

  if(typeof structure != "object" || structure === null)
    return null;

  for(const [key, nested] of Object.entries(structure)) {
    if(key == "*") {
      if(typeof data != "object" || data === null)
        return at("*");

      for(const [index, item] of Object.entries(data)) {
        const missing = missingStructure(item, nested, at(index));

        if(missing !== null)
          return missing;
      }

      continue;
    }

    if(typeof data != "object" || data === null || !Object.hasOwn(data, key))
      return at(key);

    const missing = missingStructure(Reflect.get(data, key), nested, at(key));

    if(missing !== null)
      return missing;
  }

  return null;
}

// Whether validation errors asked for are a list of fields, rather than fields with messages.
export function isFieldList(errors: readonly string[] | Readonly<Record<string, string>>): errors is readonly string[] {
  return Array.isArray(errors);
}
