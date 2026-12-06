// `coven key:generate` (H22): a key written to .env's APP_KEY — added, or in the line that's there; one already
// set kept unless --force says otherwise; --show only showing one; no .env, said.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");

const base = await mkdtemp(join(tmpdir(), "coven-key-"));
const coven = async argv => {
  const out = { text: "", write(text) { out.text += text; } };
  const code = await new ConsoleKernel(new Application({ basePath: base, config: {} }), { stdout: out, stderr: out }).handle(argv);
  return { code, out: out.text };
};
const env = () => readFile(join(base, ".env"), "utf8");
const KEY = /^base64:[A-Za-z0-9+/]{43}=$/;

try {
  const missing = await coven(["key:generate"]);
  check("no .env: said", missing.code == 1 && missing.out.includes("There's no .env to write the key to: copy .env.example to .env first."), missing.out);

  await writeFile(join(base, ".env"), "APP_NAME=Ledger\nAPP_KEY=\nAPP_DEBUG=true\n");
  const set = await coven(["key:generate"]);
  const first = /^APP_KEY=(.*)$/m.exec(await env())?.[1] ?? "";
  check("key:generate: base64 and 32 random bytes, in APP_KEY's line, the rest as it was", set.code == 0 && KEY.test(first) && (await env()).startsWith("APP_NAME=Ledger\nAPP_KEY=base64:") && (await env()).endsWith("\nAPP_DEBUG=true\n") && set.out.includes("Set the app's key in .env."), await env());

  const again = await coven(["key:generate"]);
  check("…a key already there: kept, unless --force", again.code == 1 && again.out.includes("The app has a key already.") && (await env()).includes(first));
  await coven(["key:generate", "--force"]);
  check("…--force: replaced", !(await env()).includes(first) && KEY.test(/^APP_KEY=(.*)$/m.exec(await env())?.[1] ?? ""));

  await writeFile(join(base, ".env"), "APP_NAME=Ledger");
  await coven(["key:generate"]);
  check("…no APP_KEY line: one added", /^APP_NAME=Ledger\nAPP_KEY=base64:\S+\n$/.test(await env()), await env());

  const shown = await coven(["key:generate", "--show"]);
  check("--show: a key shown, nothing written", KEY.test(shown.out.trim()) && !(await env()).includes(shown.out.trim()), shown.out);
} finally {
  await rm(base, { recursive: true, force: true });
}
