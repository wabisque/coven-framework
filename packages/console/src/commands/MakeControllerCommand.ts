import Command from "#console/Command";
import { controllerStub, generated, writeNewFile } from "#internal/generators";

// `make:controller` (H50), as Laravel's: a new controller in `app/Http/Controllers/` — with --resource, the methods of a resource's routes (index, show, store, update, destroy).
export default class MakeControllerCommand extends Command.signature(`make:controller
  {name : The controller's class, as StudentController, or Admin/StudentController for one in a folder}
  {--r|resource : With index, show, store, update and destroy}`) {
  override readonly description = "Make a new controller";

  async handle() {
    const { relative, className } = generated("controller", "app/Http/Controllers", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, controllerStub(className, Boolean(this.option("resource"))));
    this.info(`Made ${relative}.`);

    return 0;
  }
}
