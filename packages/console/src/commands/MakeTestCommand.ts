import Command from "#console/Command";
import { featureTestStub, generated, unitTestStub, writeNewFile } from "#internal/generators";

// `make:test` (H72), as Laravel's: a new test in `tests/Feature/` (one that asks the app as a client does, with a database), or with `--unit` in `tests/Unit/` (one that starts nothing). Named as `Students`, or
// `StudentsTest` (the Test is dropped), `Admin/Students` for one in a folder; the file is `Students.test.ts`, which the starter's `npm test` finds.
export default class MakeTestCommand extends Command.signature(`make:test
  {name : The test's name, as Students (the file is Students.test.ts)}
  {--unit : A unit test, in tests/Unit, with nothing of the app started}`) {
  override readonly description = "Make a new test";

  async handle() {
    const unit = this.option("unit") === true;
    const { relative, className } = generated("test", unit ? "tests/Unit" : "tests/Feature", this.argument("name"));
    const stem = className.length > 4 && className.endsWith("Test") ? className.slice(0, -4) : className;

    const file = relative.replace(new RegExp(`${className}\\.ts$`), `${stem}.test.ts`);

    await writeNewFile(this.app.basePath, file, unit ? unitTestStub(stem) : featureTestStub(stem));
    this.info(`Made ${file}.`);
    this.comment(`Run it with npm test: it passes as it is, and is yours to change into what ${stem} should do.`);

    return 0;
  }
}
