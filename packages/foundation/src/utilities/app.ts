import type { Abstract } from "@coven-js/container";
import type Application from "#foundation/Application";
import { currentApplication } from "#internal/application";

// The helper `app()`, as Laravel's (H50): the application that booted last; given a class or a key, what it makes — `app(Mailer)`, `app(Config)`. A binding that's scoped (a request's) can't be made from it,
// only from the request's own scope.
export function app(): Application;
export function app<TValue>(key: Abstract<TValue>): TValue;
export function app<TValue>(key?: Abstract<TValue>): Application | TValue {
  const current = currentApplication();

  return key === undefined ? current : current.make(key);
}
