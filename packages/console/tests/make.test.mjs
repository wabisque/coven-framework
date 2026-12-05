// The make: commands (H50): a controller, a form request, an API resource and a console command, each a class in its folder — named as it says, in a
// folder of its own when the name has a slash — and never written over a file that's there.
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");

const base = await mkdtemp(join(tmpdir(), "coven-make-"));
const coven = async argv => {
  const out = { text: "", write(text) { out.text += text; } };
  const code = await new ConsoleKernel(new Application({ basePath: base, config: {} }), { stdout: out, stderr: out }).handle(argv);
  return { code, out: out.text };
};
const read = file => readFile(join(base, file), "utf8");

try {
  const made = await coven(["make:controller", "StudentController"]);
  check("make:controller: app/Http/Controllers/StudentController.ts, a default-exported class with an index()", made.code == 0 && made.out.includes("Made app/Http/Controllers/StudentController.ts.") && (await read("app/Http/Controllers/StudentController.ts")).includes("export default class StudentController {") && (await read("app/Http/Controllers/StudentController.ts")).includes("async index()"), made.out);

  const resource = await coven(["make:controller", "Admin/TeacherController", "--resource"]);
  const teacher = await read("app/Http/Controllers/Admin/TeacherController.ts");
  check("…in a folder when the name has one; --resource has index, show, store, update and destroy", resource.code == 0 && ["index", "show", "store", "update", "destroy"].every(method => teacher.includes(`async ${method}()`)) && teacher.includes("class TeacherController"), resource.out);

  const again = await coven(["make:controller", "StudentController"]);
  check("…one that's there is kept, and said", again.code == 1 && again.out.includes("app/Http/Controllers/StudentController.ts is there already."), again.out);

  const bad = await coven(["make:controller", "student_controller"]);
  check("…a name that isn't a class's is said", bad.code == 1 && bad.out.includes(`A controller's name is a class's`), bad.out);

  const request = await coven(["make:request", "StoreStudentRequest"]);
  const requestFile = await read("app/Http/Requests/StoreStudentRequest.ts");
  check("make:request: a FormRequest.rules() class in app/Http/Requests", request.code == 0 && requestFile.includes('import { FormRequest } from "@coven-js/coven";') && requestFile.includes("class StoreStudentRequest extends FormRequest.rules({"), request.out);

  const resourceMade = await coven(["make:resource", "StudentResource"]);
  check("make:resource: a JsonResource in app/Http/Resources", resourceMade.code == 0 && (await read("app/Http/Resources/StudentResource.ts")).includes("class StudentResource extends JsonResource<unknown>"), resourceMade.out);

  const command = await coven(["make:command", "ImportStudents"]);
  check("make:command: a Command in app/Console/Commands, run as the kebab case of its name", command.code == 0 && (await read("app/Console/Commands/ImportStudents.ts")).includes('Command.signature("import-students")') && command.out.includes("run as import-students"), command.out);

  // The kernel loads what's in app/Console/Commands, and the generated class imports @coven-js/coven, which a temporary folder can't find: take it away.
  await rm(join(base, "app/Console/Commands/ImportStudents.ts"));

  const named = await coven(["make:command", "Sync", "--command=students:sync"]);
  check("…or as --command says", named.code == 0 && (await read("app/Console/Commands/Sync.ts")).includes('Command.signature("students:sync")'), named.out);

  await rm(join(base, "app/Console/Commands/Sync.ts"));

  const odd = await coven(["make:command", "Sync2", "--command=Not A Command"]);
  check("…a name it can't be run as is said", odd.code == 1 && odd.out.includes("run as lower case words"), odd.out);
} finally {
  await rm(base, { recursive: true });
}
