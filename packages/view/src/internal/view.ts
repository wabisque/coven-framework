import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { Application } from "@coven-js/foundation";
import { compile, componentModule, filePart, partSource } from "@mana-js/mana/compiler";

let facadeApp: Application | null = null;

// The app the View facade works for: the one that last registered ViewServiceProvider.
export function setViewApplication(app: Application) {
  facadeApp = app;
}

export function viewApplication(): Application {
  if(!facadeApp)
    throw new Error("View has no app: register ViewServiceProvider with the app first.");

  return facadeApp;
}

// A view's file, without its extension: `invoices.show` and `invoices/show` are `<path>/invoices/show`. A name that goes up a folder, or is anything but letters, digits, `_`, `-`, `.` and `/`, is an error: it comes
// from the app's code, but a name made from a request's input mustn't reach a file outside the views.
export function viewFile(name: string, path: string): string {
  const segments = name.split(/[./]/);

  if(!name || segments.some(segment => !/^[A-Za-z0-9_-]+$/.test(segment)))
    throw new Error(`"${name}" isn't a view's name: folders and the view, written \`invoices.show\` or \`invoices/show\`, in letters, digits, "_" and "-".`);

  return normalize(join(path, ...segments));
}

let installed = false;

// `"@mana-js/mana"` in a view's compiled code, as the address of the copy this package renders with: the project the view is in needn't have Mana, and a view must use the same one the server render does (its reactivity is
// shared state), whichever a project might have.
function withOwnMana(source: string): string {
  const mana = JSON.stringify(import.meta.resolve("@mana-js/mana"));

  return source.replace(/(["'])@mana-js\/mana\1/g, mana);
}

// Teaches Node to load `.mana` files, as Mana's Vite plugin compiles them: the file's module, and the script and style parts it imports by query (`?mana&type=script&lang.ts`). The style isn't loaded: a view is
// HTML, and the CSS is the page's. Once per process.
export function installLoader() {
  if(installed)
    return;

  installed = true;

  registerHooks({
    load(url, context, nextLoad) {
      const address = new URL(url);

      if(address.protocol != "file:" || !address.pathname.endsWith(".mana"))
        return nextLoad(url, context);

      const path = fileURLToPath(address);
      const compiled = compile(readFileSync(path, "utf8"), { file: relative(process.cwd(), path) });
      const part = filePart(address.search.slice(1));

      if(!part)
        return { format: "module", source: withOwnMana(componentModule(compiled)), shortCircuit: true };

      return {
        format: part.type == "script" && compiled.lang == "ts" ? "module-typescript" : "module",
        source: part.type == "style" ? "" : withOwnMana(partSource(compiled, part) ?? ""),
        shortCircuit: true,
      };
    },
  });
}
