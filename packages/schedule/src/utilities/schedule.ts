import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Config } from "@coven-js/config";
import type { Application } from "@coven-js/foundation";
import Schedule from "#schedule/Schedule";

const loaded = new WeakMap<Application, Promise<void>>();

// Fills the app's Schedule from the file that defines it: `routes/console.ts`, or `schedule.path`'s, from the app's base path — a
// module whose default export is a function given the Schedule. There being no file is an empty schedule; a file that isn't one
// is an error. Done once for an app.
export function loadSchedule(app: Application): Promise<void> {
  let done = loaded.get(app);

  if(!done) {
    done = load(app);
    loaded.set(app, done);
    done.catch(() => loaded.delete(app));
  }

  return done;
}

async function load(app: Application): Promise<void> {
  const given = app.make(Config).get("schedule.path");
  const path = join(app.basePath, typeof given == "string" && given ? given : join("routes", "console.ts"));
  const module: unknown = await import(pathToFileURL(path).href).catch((error: unknown) => {
    if(error instanceof Error && "code" in error && error.code == "ERR_MODULE_NOT_FOUND" && error.message.includes(path))
      return null;

    throw error;
  });

  if(module === null)
    return;

  const define = typeof module == "object" && module !== null && "default" in module ? module.default : undefined;

  if(typeof define != "function")
    throw new Error(`${path} must export a function by default, which is given the schedule: export default function(schedule: Schedule) { … }.`);

  await define(app.make(Schedule));
}
