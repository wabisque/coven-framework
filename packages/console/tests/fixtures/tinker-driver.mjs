// What a project's `coven.ts` does, for the fixture app, with the process's own stdin and stdout: for a test to run as a subprocess.
import { fileURLToPath } from "node:url";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");

const app = new Application({ basePath: fileURLToPath(new URL("./tinker", import.meta.url)), config: { app: { env: "local" } } });

process.exitCode = await new ConsoleKernel(app, { name: "node coven" }).handle(process.argv.slice(2));
