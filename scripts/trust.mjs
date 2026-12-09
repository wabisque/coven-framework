// Lets CI publish without a token: for each package, tells npm to trust this repository's workflow (`ci.yml`) as a publisher (OIDC, "trusted publishing"). Run it once, from a terminal where you're
// logged in to npm (`npm login`); npm asks for your two-factor code. `node scripts/trust.mjs` says what it would do; `node scripts/trust.mjs --apply` does it, and `--list` shows what's trusted.
// `node scripts/trust.mjs --apply @coven-js/storage` does only the packages named (a new one, once it has been published by hand: npm can only trust a package that exists). Every call is an account change, so
// npm asks for a one-time code each time (a browser sign-in, which a stored token can't give): for the whole set that is one prompt a package, and a package that already trusts the workflow fails, which is said and passed by. The repository is the one the packages' `repository.url` names, which has to be the one GitHub knows.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const apply = process.argv.includes("--apply");
const list = process.argv.includes("--list");
const only = process.argv.slice(2).filter(argument => !argument.startsWith("--"));
const packages = readdirSync(join(root, "packages")).flatMap(folder => {
  const file = join(root, "packages", folder, "package.json");

  return existsSync(file) ? [JSON.parse(readFileSync(file, "utf8"))] : [];
}).filter(json => !json.private && (only.length == 0 || only.includes(json.name)));
const repository = String(packages[0]?.repository?.url ?? "").match(/github\.com[/:]([^/]+\/[^/.]+)/)?.[1];

const unknown = only.filter(name => !packages.some(json => json.name == name));

if(unknown.length) {
  console.error(`trust: no package named ${unknown.join(", ")}.`);
  process.exit(1);
}

if(!repository) {
  console.error("trust: the packages' repository.url isn't a GitHub repository.");
  process.exit(1);
}

for(const { name } of packages) {
  const args = list ? ["trust", "list", name] : ["trust", "github", name, "--repo", repository, "--file", "ci.yml", "--allow-publish", "--yes"];

  console.log(`${apply || list ? "" : "would run: "}npm ${args.join(" ")}`);

  if(apply || list) {
    const result = spawnSync("npm", args, { stdio: "inherit", shell: process.platform == "win32" });

    if(result.status != 0 && !list)
      console.error(`trust: ${name} failed (it may trust the workflow already); go on.`);
  }
}
