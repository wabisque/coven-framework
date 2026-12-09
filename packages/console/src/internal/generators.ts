import { access, mkdir, writeFile } from "node:fs/promises";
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

// A class the app has already, that a stub imports (a policy's model, a listener's event): its name, and the starter's `#app/…` path to it.
export function imported(kind: string, folder: string, name: string): { readonly className: string; readonly specifier: string } {
  const { relative, className } = generated(kind, folder, name);

  return { className, specifier: `#${relative.replace(/\.ts$/, "").replaceAll("\\", "/")}` };
}

export async function fileExists(base: string, relative: string): Promise<boolean> {
  return access(join(base, relative)).then(() => true, () => false);
}

// The stubs that follow (H68) are written for the starter's compiler: a type is imported with `import type` (Node's type stripping keeps a plain import of what isn't there when it runs), and a
// parameter that has nothing to do yet starts with `_` (the starter's tsconfig refuses unused ones).
export function middlewareStub(className: string): string {
  return `import type { Next, Request } from "@coven-js/coven";\n\n// Runs around a route: before \`next(request)\` for what's asked, after it for the answer (\`const response = await next(request)\`). Give it a name with \`router.aliasMiddleware("name", ${className})\`, or use the class in a route's \`.middleware()\`.\nexport default class ${className} {\n  async handle(request: Request, next: Next) {\n    return next(request);\n  }\n}\n`;
}

export function policyStub(className: string, model: { readonly className: string; readonly specifier: string }): string {
  return `import { Policy } from "@coven-js/coven";\nimport ${model.className} from "${model.specifier}";\n\n// What may be done to a ${model.className}: an ability is a method given the user and the model, answering true, false, or \`this.deny("why not")\`.\n//\n//   update(user: User, ${lower(model.className)}: ${model.className}) {\n//     return ${lower(model.className)}.user_id == user.id;\n//   }\nexport default class ${className} extends Policy.for(${model.className}) {}\n`;
}

export function jobStub(className: string): string {
  return `import { Job } from "@coven-js/coven";\n\n// Work for a worker to do later: \`await ${className}.dispatch(…)\` with what the constructor takes. What it keeps is its own properties, as JSON, so keep ids and plain values (find the model in handle()), and say how it's tried: \`tries\`, \`backoff\`, \`timeout\`.\nexport default class ${className} extends Job {\n  async handle() {\n    //\n  }\n}\n`;
}

export function eventStub(className: string): string {
  return `// Something that happened, carrying what listeners need: \`await Event.dispatch(new ${className}(…))\`. Keep ids and plain values, not models, so a queued listener can be given it as JSON.\nexport default class ${className} {\n  //\n}\n`;
}

export function listenerStub(className: string, event: { readonly className: string; readonly specifier: string } | null, queued: boolean): string {
  const type = event === null ? "" : `import type ${event.className} from "${event.specifier}";\n`;

  if(queued)
    return `import { QueuedListener${event === null ? "" : ", type EventData"} } from "@coven-js/coven";\n${type}\n// Pushed to the queue with the event's data when the event is dispatched, and handled by a worker (which finds it in a folder of \`queue.paths\`, as app/Listeners is in the starter). Name it in the listen() of a provider that extends EventServiceProvider.\nexport default class ${className} extends QueuedListener${event === null ? "" : `<${event.className}>`} {\n  async handleEvent(${event === null ? "" : `_event: EventData<${event.className}>`}) {\n    //\n  }\n}\n`;

  return `${type}${type === "" ? "" : "\n"}// Called with each event it's named for, in the listen() of a provider that extends EventServiceProvider: its handle() is given the event, and an answer of false keeps the listeners after it from it.\nexport default class ${className} {\n  handle(${event === null ? "" : `_event: ${event.className}`}) {\n    //\n  }\n}\n`;
}

export function mailStub(className: string): string {
  return `import { Mailable } from "@coven-js/coven";\n\n// An email: build() says its subject and its lines — or \`html()\` or \`view()\` for a body of its own. Send it with \`await Mail.to(address).send(new ${className}())\`.\nexport default class ${className} extends Mailable {\n  build() {\n    this.subject("${words(className)}").line("//");\n  }\n}\n`;
}

export function notificationStub(className: string): string {
  return `import { MailMessage, Notification } from "@coven-js/coven";\n\n// Something to tell someone, by the channels via() names (\`mail\`, \`database\`, \`broadcast\`): \`await Notifications.send(user, new ${className}())\`.\nexport default class ${className} extends Notification {\n  via() {\n    return ["mail"];\n  }\n\n  toMail() {\n    return new MailMessage().subject("${words(className)}").line("//");\n  }\n}\n`;
}

export function ruleStub(className: string): string {
  return `import type { ValidationRule } from "@coven-js/coven";\n\n// A rule of the app's own, for a field's list of rules (\`["required", new ${className}()]\`): validate() says why a value doesn't pass, by calling fail() — \`:attribute\` in its message is the field's name — and may be async.\nexport default class ${className} implements ValidationRule {\n  validate(_attribute: string, value: unknown, fail: (message: string) => void) {\n    if(typeof value != "string")\n      fail("The :attribute must be text.");\n  }\n}\n`;
}

export function providerStub(className: string): string {
  return `import { ServiceProvider } from "@coven-js/coven";\n\n// What register() binds, and what boot() sets up once everything's registered. Add it to the providers in bootstrap/app.ts.\nexport default class ${className} extends ServiceProvider {\n  override register() {\n    //\n  }\n\n  override boot() {\n    //\n  }\n}\n`;
}

// StudentPolicy's model is Student (Admin/StudentPolicy's too); a name that doesn't end in Policy, or is only that, says none.
export function modelOfPolicy(name: string): string | null {
  const last = name.split("/").at(-1) ?? "";

  return last.length > "Policy".length && last.endsWith("Policy") ? last.slice(0, -"Policy".length) : null;
}

const lower = (className: string) => className.charAt(0).toLowerCase() + className.slice(1);
const words = (className: string) => className.replace(/([a-z0-9])([A-Z])/g, "$1 $2");

// What `make:test` (H72) writes: a Feature test that asks the app as a client does — `GET /up`, which every starter answers, so it passes as it is — beside the setup the starter's tests share (the app, a
// test client, a database made clean for each test); a Unit test with nothing started. Both are for the starter's `npm test`, which finds `tests/**/*.test.ts`.
export function featureTestStub(name: string): string {
  return `import { after, test } from "node:test";
import { createTestClient, useDatabase } from "@coven-js/testing";
import { createApp } from "#bootstrap/app";

// ${name}: what a client sees. Each test asks the app as a client does and checks the answer; useDatabase() gives each a database as it was after migrating (npm test migrates first).
const app = createApp();
const client = await createTestClient(app);

useDatabase(app);
after(() => client.close());

// Replace this with what ${name} should do: client.getJson("/api/…"), postJson(…), then assertOk(), assertForbidden(), assertJsonPath("…", …).
test("GET /up answers {status: ok}", async () => {
  (await client.getJson("/up")).assertOk().assertJsonPath("status", "ok");
});
`;
}

export function unitTestStub(name: string): string {
  return `import assert from "node:assert/strict";
import { test } from "node:test";

// ${name}: a unit on its own, with nothing of the app started: import what it tests and call it.
test("${name} says what it checks", () => {
  // Replace this with a call to what ${name} tests.
  assert.equal([1, 2, 3].length, 3);
});
`;
}
