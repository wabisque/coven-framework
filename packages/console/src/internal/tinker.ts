import { readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, join } from "node:path";
import type { Readable } from "node:stream";
import { PassThrough } from "node:stream";
import { pathToFileURL } from "node:url";
import { inspect } from "node:util";
import type { Application } from "@coven-js/foundation";

// What `tinker` (H78) puts in reach: the app, what `@coven-js/coven` exports (the facades, the helpers), and the app's models, each
// default export in `app/Models` under its file's name — a model before a facade of its name, as an app's own would be.
export interface TinkerScope {
  readonly scope: Record<string, unknown>;
  readonly models: string[];
  // What `@coven-js/coven` exports under a name Node has a global of (`Request`, `Event`, `Storage`, …): Coven's is the one in reach.
  readonly shadowed: string[];
  readonly notes: string[];
}

const UMBRELLA = "@coven-js/coven";

// A name that can be a function's parameter, which is what it is in `--execute`.
function usable(name: string) {
  try {
    new Function(name, "");

    return /^[A-Za-z_$][\w$]*$/.test(name);
  } catch {
    return false;
  }
}

// `@coven-js/coven` as the app has it: found from the app's own folder, then as this package would find it.
async function umbrella(app: Application): Promise<Record<string, unknown> | null> {
  const name: string = UMBRELLA;

  try {
    const path = createRequire(join(app.basePath, "package.json")).resolve(name);

    return await import(pathToFileURL(path).href) as Record<string, unknown>;
  } catch {
    // Not there from the app's folder; try as this package sees it.
  }

  try {
    return await import(name) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function tinkerScope(app: Application): Promise<TinkerScope> {
  const scope: Record<string, unknown> = {};
  const shadowed: string[] = [];
  const notes: string[] = [];
  const exported = await umbrella(app);

  if(exported) {
    for(const [name, value] of Object.entries(exported)) {
      if(!usable(name))
        continue;

      scope[name] = value;

      if(name in globalThis)
        shadowed.push(name);
    }
  } else {
    notes.push(`${UMBRELLA} couldn't be loaded from the app, so the facades aren't in reach: only app and the models are.`);
  }

  const models: string[] = [];
  const directory = join(app.basePath, "app", "Models");
  const files = await readdir(directory, { recursive: true }).catch(() => []);

  for(const file of files.filter((name) => /\.(ts|mts|js|mjs)$/.test(name) && !/\.d\.m?ts$/.test(name)).sort()) {
    const name = basename(file).replace(/\.[^.]+$/, "");

    try {
      const module = await import(pathToFileURL(join(directory, file)).href) as { default?: unknown };

      if(typeof module.default == "function" && usable(name)) {
        scope[name] = module.default;
        models.push(name);
      }
    } catch(error) {
      notes.push(`app/Models/${file} didn't load: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  scope["app"] = app;

  return { scope, models, shadowed: shadowed.sort(), notes };
}

const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as new (...parts: string[]) => (...values: unknown[]) => Promise<unknown>;

// Runs `code` with the scope's names in reach: an expression, whose value it gives back, or — when it isn't one — statements,
// which give back what they `return`.
export async function evaluate(code: string, scope: Record<string, unknown>) {
  const names = Object.keys(scope);
  const values = names.map((name) => scope[name]);
  let run: (...values: unknown[]) => Promise<unknown>;

  try {
    run = new AsyncFunction(...names, `return (${code}\n);`);
  } catch(error) {
    if(!(error instanceof SyntaxError))
      throw error;

    run = new AsyncFunction(...names, code);
  }

  return run(...values);
}

// A value as the prompt shows it.
export function show(value: unknown, ansi: boolean) {
  return inspect(value, { colors: ansi, depth: 4, breakLength: 100 });
}

type Listener = (...args: unknown[]) => void;

// What the app's `Log.handleUncaught()` put on the process ends it on the first error nothing caught, as a server should; at a prompt
// that would end the session on a typo in a promise. Takes those off, has `report` say what was thrown, and gives back what puts them back.
export function keepAlive(report: (error: unknown) => void): () => void {
  const kinds = ["uncaughtException", "unhandledRejection"] as const;
  const saved = kinds.map((kind) => [kind, process.listeners(kind) as unknown as Listener[]] as const);
  const handler: Listener = (error) => report(error);

  for(const kind of kinds) {
    process.removeAllListeners(kind);
    process.on(kind, handler as never);
  }

  return () => {
    for(const kind of kinds)
      process.off(kind, handler as never);

    for(const [kind, listeners] of saved)
      for(const listener of listeners)
        process.on(kind, listener as never);
  };
}

// Lines read from a pipe (a script, a test) arrive all at once, and Node's prompt would start each as the one before was awaited: a
// `const s = await …` and the line after it would run together, and results would come out of order. This gives the prompt a line at a
// time, the next once it has shown its prompt for the one before, which it does after a value and after an error alike. (A terminal
// types one line at a time; this is for what isn't one.) The input stays open while a line is being answered, so the prompt isn't
// closed when an error comes, as Node's doesn't prompt again once it is.
export function gateLines(source: Readable): { readonly input: Readable; readonly shown: () => void; readonly close: () => void } {
  const input = new PassThrough();
  let pending = "";
  let finished = false;
  let ready = true;

  const next = () => {
    if(!ready)
      return;

    const newline = pending.indexOf("\n");

    if(newline >= 0) {
      ready = false;
      input.write(pending.slice(0, newline + 1));
      pending = pending.slice(newline + 1);
    } else if(finished) {
      if(pending) {
        ready = false;
        input.write(`${pending}\n`);
        pending = "";
      } else {
        input.end();
      }
    }
  };

  const read = (chunk: Buffer | string) => {
    pending += chunk.toString();
    next();
  };
  const end = () => {
    finished = true;
    next();
  };

  source.on("data", read);
  source.on("end", end);

  return {
    input,
    // The prompt was shown: the line before is answered.
    shown: () => {
      ready = true;
      setImmediate(next);
    },
    // Lets go of the source, which a pipe that isn't ended (`.exit` came first) would otherwise keep the process for.
    close: () => {
      source.off("data", read);
      source.off("end", end);
      source.pause();
    },
  };
}
