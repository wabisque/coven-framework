import { existsSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";
import { Config } from "@coven-js/config";
import type { Application } from "@coven-js/foundation";
import type { Component } from "@mana-js/mana";
import { renderToString } from "@mana-js/mana";
import { installLoader, viewFile } from "#internal/view";

// Finds and renders the app's views (H51): a view's name is its file under the views folder, `invoices.show` or `invoices/show` for `invoices/show.mana`. A view is a Mana component (a `.mana` file, or a
// `.ts` one that default-exports a component), and its data is its props. It's rendered by Mana's `renderToString()`: nothing runs in it that a server can't, no `onMounted()`.
export default class ViewManager {
  private readonly app: Application;

  constructor(app: Application) {
    this.app = app;
  }

  // The folder the views are in.
  get path(): string {
    const configured = this.app.make(Config).get("view.path");
    const path = typeof configured == "string" && configured ? configured : "resources/views";

    return isAbsolute(path) ? path : join(this.app.basePath, path);
  }

  exists(name: string): boolean {
    return this.file(name) !== null;
  }

  async render(name: string, data: Readonly<Record<string, unknown>> = {}): Promise<string> {
    const file = this.file(name);

    if(file === null)
      throw new Error(`There's no view named "${name}": add ${viewFile(name, this.path)}.mana (or .ts) under ${this.path}.`);

    installLoader();

    const module: unknown = await import(pathToFileURL(file).href);
    const component: unknown = typeof module == "object" && module !== null ? Reflect.get(module, "default") : undefined;

    if(typeof component != "object" || component === null)
      throw new Error(`The view "${name}" must default-export a component: its .mana file, or a .ts file's default export.`);

    return renderToString(component as Component, { props: data });
  }

  private file(name: string): string | null {
    const base = viewFile(name, this.path);

    return [".mana", ".ts"].map(extension => base + extension).find(file => existsSync(file)) ?? null;
  }
}
