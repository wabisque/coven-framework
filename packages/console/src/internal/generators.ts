import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import CommandError from "#console/CommandError";

// The files the make: commands write (H50): a class named as `StudentController` or in a folder of its own, `Admin/StudentController`, in the folder its
// kind lives in; one that's there is never written over.
export interface Generated {
  // Where it goes, from the app's base.
  readonly relative: string;
  readonly className: string;
}

export function generated(kind: string, folder: string, name: string): Generated {
  const parts = name.split("/");
  const className = parts.at(-1) ?? "";

  if(parts.some(part => !/^[A-Z][A-Za-z0-9]*$/.test(part)))
    throw new CommandError(`A ${kind}'s name is a class's — as StudentController, or Admin/StudentController for one in a folder; "${name}" isn't.`);

  return { relative: join(folder, ...parts.slice(0, -1), `${className}.ts`), className };
}

export async function writeNewFile(base: string, relative: string, contents: string) {
  const path = join(base, relative);

  await mkdir(dirname(path), { recursive: true });

  try {
    await writeFile(path, contents, { flag: "wx" });
  } catch(error) {
    if(error instanceof Error && "code" in error && error.code == "EEXIST")
      throw new CommandError(`${relative} is there already.`);

    throw error;
  }
}

export function controllerStub(className: string, resource: boolean): string {
  const methods = resource
    ? ["index", "show", "store", "update", "destroy"]
    : ["index"];
  const body = methods.map(method => `  async ${method}() {\n    //\n  }`).join("\n\n");

  return `// What the routes name it for (\`Route.get("/things", [${className}, "index"])\`); give it a \`static readonly requests = { store: SomeRequest }\` for the form requests its methods take.\nexport default class ${className} {\n${body}\n}\n`;
}

export function requestStub(className: string): string {
  return `import { FormRequest } from "@coven-js/coven";\n\nexport default class ${className} extends FormRequest.rules({\n  //\n}) {}\n`;
}

export function resourceStub(className: string): string {
  return `import { JsonResource } from "@coven-js/coven";\n\nexport default class ${className} extends JsonResource<unknown> {\n  override toArray() {\n    return this.resource;\n  }\n}\n`;
}

export function commandStub(className: string, signature: string): string {
  return `import { Command } from "@coven-js/coven";\n\nexport default class ${className} extends Command.signature("${signature}") {\n  override readonly description = "";\n\n  async handle() {\n    //\n\n    return 0;\n  }\n}\n`;
}
