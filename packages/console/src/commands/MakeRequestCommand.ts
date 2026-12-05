import Command from "#console/Command";
import { generated, requestStub, writeNewFile } from "#internal/generators";

// `make:request` (H50), as Laravel's: a new form request in `app/Http/Requests/`.
export default class MakeRequestCommand extends Command.signature(`make:request
  {name : The request's class, as StoreStudentRequest}`) {
  override readonly description = "Make a new form request";

  async handle() {
    const { relative, className } = generated("request", "app/Http/Requests", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, requestStub(className));
    this.info(`Made ${relative}.`);

    return 0;
  }
}
