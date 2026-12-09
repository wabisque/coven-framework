// The make: commands (H50, H68): a controller, a form request, an API resource and a console command; a middleware, a policy, a job, an event, a listener,
// a mail, a notification, a rule and a provider — each a class in its folder, named as it says, in a folder of its own when the name has a slash, and never
// written over a file that's there. (That what they write compiles and loads was checked in the starter, H68; here it's what they say.)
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

  // H68: the rest of Laravel's generators that Coven has classes for.
  const middleware = await coven(["make:middleware", "EnsureTeacher"]);
  const middlewareFile = await read("app/Http/Middleware/EnsureTeacher.ts");
  check("make:middleware: app/Http/Middleware, handle(request, next) — its types imported as types, and how to name it said", middleware.code == 0 && middlewareFile.includes('import type { Next, Request } from "@coven-js/coven";') && middlewareFile.includes("async handle(request: Request, next: Next)") && middleware.out.includes('router.aliasMiddleware("ensure-teacher", EnsureTeacher)'), middleware.out);

  const roleMiddleware = await coven(["make:middleware", "Admin/CheckRole"]);
  check("…its alias is made from its own name", roleMiddleware.code == 0 && roleMiddleware.out.includes('router.aliasMiddleware("check-role", CheckRole)'), roleMiddleware.out);

  const policy = await coven(["make:policy", "StudentPolicy"]);
  const policyFile = await read("app/Policies/StudentPolicy.ts");
  check("make:policy: app/Policies, Policy.for() the model the name says (StudentPolicy is for Student), registering it said", policy.code == 0 && policyFile.includes('import Student from "#app/Models/Student";') && policyFile.includes("class StudentPolicy extends Policy.for(Student)") && policy.out.includes("Gate.policies(StudentPolicy)"), policy.out);
  check("…the model not being there is said, not silently written over", policy.out.includes("There's no app/Models/Student.ts yet"), policy.out);

  const staff = await coven(["make:policy", "Admin/StaffPolicy", "--model=Admin/Staff"]);
  const staffFile = await read("app/Policies/Admin/StaffPolicy.ts");
  check("…--model says another, in a folder too", staff.code == 0 && staffFile.includes('import Staff from "#app/Models/Admin/Staff";') && staffFile.includes("Policy.for(Staff)"), staff.out);

  const badModel = await coven(["make:policy", "OddPolicy", "--model=odd_model"]);
  check("…a model's name that isn't a class's is said", badModel.code == 1 && badModel.out.includes("A model's name is a class's"), badModel.out);

  const noModel = await coven(["make:policy", "Policy"]);
  check("…a name with no model in it (only Policy, or not ending in it) says which model is wanted", noModel.code == 1 && noModel.out.includes("Say which model the policy is for"), noModel.out);

  const clash = await coven(["make:policy", "Student", "--model=Student"]);
  check("…and one named as its model (a clash in its own file) is refused", clash.code == 1 && clash.out.includes("can't be named for its model's class"), clash.out);

  const job = await coven(["make:job", "SendReminder"]);
  const jobFile = await read("app/Jobs/SendReminder.ts");
  check("make:job: a Job in app/Jobs with handle()", job.code == 0 && jobFile.includes("class SendReminder extends Job") && jobFile.includes("async handle()"), job.out);

  const event = await coven(["make:event", "InvitationAccepted"]);
  check("make:event: a plain class in app/Events", event.code == 0 && (await read("app/Events/InvitationAccepted.ts")).includes("export default class InvitationAccepted {"), event.out);

  const plain = await coven(["make:listener", "LogAcceptance", "--event=InvitationAccepted"]);
  const plainFile = await read("app/Handlers/LogAcceptance.ts");
  check("make:listener: a plain one is in app/Handlers (a queue folder takes only jobs), handle() given the event, imported as a type", plain.code == 0 && plainFile.includes('import type InvitationAccepted from "#app/Events/InvitationAccepted";') && plainFile.includes("handle(_event: InvitationAccepted)"), plain.out);

  const queued = await coven(["make:listener", "NotifyInviter", "--queued", "--event=InvitationAccepted"]);
  const queuedFile = await read("app/Listeners/NotifyInviter.ts");
  check("…--queued is a QueuedListener in app/Listeners, where the worker finds it, handleEvent() given the event's data", queued.code == 0 && queuedFile.includes('import { QueuedListener, type EventData } from "@coven-js/coven";') && queuedFile.includes("extends QueuedListener<InvitationAccepted>") && queuedFile.includes("handleEvent(_event: EventData<InvitationAccepted>)") && queued.out.includes("queue.paths"), queued.out);

  const bare = await coven(["make:listener", "Bare", "--queued"]);
  const bareFile = await read("app/Listeners/Bare.ts");
  check("…with no --event, neither takes an event's type", bare.code == 0 && bareFile.includes("extends QueuedListener {") && bareFile.includes("handleEvent() {") && !bareFile.includes("import type"), bare.out);

  const mail = await coven(["make:mail", "WelcomeMail"]);
  const mailFile = await read("app/Mail/WelcomeMail.ts");
  check("make:mail: a Mailable in app/Mail, build() with a subject made from its name", mail.code == 0 && mailFile.includes("class WelcomeMail extends Mailable") && mailFile.includes('this.subject("Welcome Mail")'), mail.out);

  const notification = await coven(["make:notification", "InvitationReceived"]);
  const notificationFile = await read("app/Notifications/InvitationReceived.ts");
  check("make:notification: a Notification in app/Notifications, by mail", notification.code == 0 && notificationFile.includes("class InvitationReceived extends Notification") && notificationFile.includes('return ["mail"];') && notificationFile.includes("toMail()"), notification.out);

  const rule = await coven(["make:rule", "ValidStudentNumber"]);
  const ruleFile = await read("app/Rules/ValidStudentNumber.ts");
  check("make:rule: a ValidationRule in app/Rules — imported as a type, its unused attribute marked as unused", rule.code == 0 && ruleFile.includes('import type { ValidationRule } from "@coven-js/coven";') && ruleFile.includes("implements ValidationRule") && ruleFile.includes("validate(_attribute: string, value: unknown, fail: (message: string) => void)"), rule.out);

  const provider = await coven(["make:provider", "BillingServiceProvider"]);
  check("make:provider: a ServiceProvider in app/Providers, adding it to bootstrap/app.ts said", provider.code == 0 && (await read("app/Providers/BillingServiceProvider.ts")).includes("extends ServiceProvider") && provider.out.includes("bootstrap/app.ts"), provider.out);

  // What the starter's compiler needs of every stub (H68): a type imported as a type (Node's type stripping keeps a plain import of what has no value, and the file fails to load), and no
  // parameter left unused (its tsconfig refuses them).
  const stubs = ["app/Http/Middleware/EnsureTeacher.ts", "app/Policies/StudentPolicy.ts", "app/Jobs/SendReminder.ts", "app/Events/InvitationAccepted.ts", "app/Handlers/LogAcceptance.ts", "app/Listeners/NotifyInviter.ts", "app/Listeners/Bare.ts", "app/Mail/WelcomeMail.ts", "app/Notifications/InvitationReceived.ts", "app/Rules/ValidStudentNumber.ts", "app/Providers/BillingServiceProvider.ts"];
  const typeOnly = ["Next", "Request", "ValidationRule", "EventData"];
  let typeProblem = "";

  for(const file of stubs) {
    const text = await read(file);
    // What a name is used in is the code, not a message or a comment that happens to say it.
    const code = text.replace(/\/\/.*$/gm, "").replace(/"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, '""');

    for(const [, names, from] of text.matchAll(/^import (?!type\b)\{([^}]*)\} from "([^"]+)"/gm))
      for(const name of typeOnly)
        if(new RegExp(`(^|,)\\s*${name}\\s*(,|$)`).test(names))
          typeProblem += `${file} imports ${name} from ${from} as a value. `;

    for(const [, parameters] of text.matchAll(/(?:handle|handleEvent|validate|via|toMail)\(([^)]*)\)/g))
      for(const parameter of parameters.split(",").map(part => part.trim().split(":")[0] ?? "").filter(Boolean))
        if(!parameter.startsWith("_") && !new RegExp(`\\b${parameter}\\b`).test(code.slice(code.indexOf(parameters) + parameters.length)))
          typeProblem += `${file}: ${parameter} is unused. `;
  }

  check("every stub: types are imported as types, and no parameter is left unused", typeProblem == "", typeProblem);

  const again2 = await coven(["make:job", "SendReminder"]);
  check("…and one that's there is kept, for the new ones too", again2.code == 1 && again2.out.includes("app/Jobs/SendReminder.ts is there already."), again2.out);

  // make:test (H72): a feature test that passes as it is, and a unit one.
  const feature = await coven(["make:test", "Students"]);
  const featureFile = await read("tests/Feature/Students.test.ts");
  check("make:test: tests/Feature/Students.test.ts, which npm test finds, the starter's setup (the app, a client, useDatabase) and a GET /up that passes as it is", feature.code == 0 && feature.out.includes("Made tests/Feature/Students.test.ts.") && featureFile.includes('import { createApp } from "#bootstrap/app";') && featureFile.includes("useDatabase(app);") && featureFile.includes('(await client.getJson("/up")).assertOk().assertJsonPath("status", "ok");'), feature.out);
  const unit = await coven(["make:test", "Grading", "--unit"]);
  const unitFile = await read("tests/Unit/Grading.test.ts");
  check("--unit: tests/Unit/Grading.test.ts, node:test and assert, nothing of the app started", unit.code == 0 && unitFile.includes('import assert from "node:assert/strict";') && !unitFile.includes("bootstrap") && !unitFile.includes("createTestClient"), unit.out);
  const suffixed = await coven(["make:test", "Admin/ReportsTest"]);
  check("a trailing Test is dropped (ReportsTest is Reports.test.ts), and a name with a slash is in a folder", suffixed.code == 0 && suffixed.out.includes("Made tests/Feature/Admin/Reports.test.ts.") && (await read("tests/Feature/Admin/Reports.test.ts")).includes("// Reports: what a client sees."), suffixed.out);
  check("one that's there is kept; a name that isn't a class's is refused", (await coven(["make:test", "Students"])).out.includes("tests/Feature/Students.test.ts is there already.") && (await coven(["make:test", "students"])).code == 1);

  for(const file of ["tests/Feature/Students.test.ts", "tests/Unit/Grading.test.ts"]) {
    const text = await read(file);

    check(`${file}: a stub the starter's compiler accepts: nothing imported and not used, and its comments name what it's for`, [...text.matchAll(/^import (?:type )?(?:\{([^}]*)\}|(\w+)) from /gm)].every(([, names, single]) => (names ?? single).split(",").map(name => name.trim()).filter(Boolean).every(name => new RegExp(`\\b${name}\\b`).test(text.replace(/^import .*$/gm, "")))), file);
  }

  const listing = await coven(["list"]);
  check("they're all in the command list", ["make:middleware", "make:policy", "make:job", "make:event", "make:listener", "make:mail", "make:notification", "make:rule", "make:provider", "make:test"].every(name => listing.out.includes(name)), listing.out);
} finally {
  await rm(base, { recursive: true });
}
