// Publishes the Coven packages to npm, in dependency order: `node scripts/publish.mjs` checks everything and publishes nothing (a dry run); `node scripts/publish.mjs --publish` publishes, from a
// terminal where you're logged in (`npm login`), asking for your two-factor code as npm does, or from CI with NODE_AUTH_TOKEN, or from a GitHub Actions workflow npm trusts (OIDC, `scripts/trust.mjs`). A version already on the registry is skipped, so a run that
// stopped halfway can be run again.
//
// It refuses to go on if: the packages' versions differ; a dependency is a `file:` or `workspace:` path (it wouldn't resolve for whoever installs); a package has no LICENSE, no build, or
// a license that isn't MIT; or a tarball would hold a `.env`, a key or a test.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const publish = process.argv.includes("--publish");
const run = (command, args, options = {}) => spawnSync(command, args, { cwd: root, encoding: "utf8", ...options });
const problems = [];

// What there is to publish.
const packages = readdirSync(join(root, "packages")).flatMap(folder => {
  const file = join(root, "packages", folder, "package.json");

  return existsSync(file) ? [{ dir: join(root, "packages", folder), json: JSON.parse(readFileSync(file, "utf8")) }] : [];
}).filter(each => !each.json.private);
const names = new Set(packages.map(each => each.json.name));
const versions = new Set(packages.map(each => each.json.version));

if(versions.size != 1)
  problems.push(`The packages are at different versions: ${[...versions].join(", ")}. They're released together.`);

for(const { json, dir } of packages) {
  const at = json.name;

  if(json.license != "MIT" || !existsSync(join(dir, "LICENSE")))
    problems.push(`${at}: needs "license": "MIT" and a LICENSE file.`);

  if(json.publishConfig?.access != "public")
    problems.push(`${at}: publishConfig.access must be "public".`);

  for(const [kind, list] of Object.entries({ dependencies: json.dependencies, peerDependencies: json.peerDependencies, optionalDependencies: json.optionalDependencies }))
    for(const [name, range] of Object.entries(list ?? {}))
      if(String(range).startsWith("file:") || String(range).startsWith("workspace:") || (name.startsWith("@coven-js/") && !names.has(name)))
        problems.push(`${at}: ${kind} ${name} is "${range}", which won't resolve for whoever installs it.`);

  if(!json.bin && !existsSync(join(dir, "build", "index.js")))
    problems.push(`${at}: has no build (run \`npx tsc -b\` from the root first).`);
}

// Dependency order: a package after those it needs.
const ordered = [];
const seen = new Set();
const visit = each => {
  if(seen.has(each.json.name))
    return;

  seen.add(each.json.name);

  for(const name of Object.keys(each.json.dependencies ?? {})) {
    const needed = packages.find(other => other.json.name == name);

    if(needed)
      visit(needed);
  }

  ordered.push(each);
};

packages.forEach(visit);

// What each tarball would hold.
for(const each of ordered) {
  const packed = run("npm", ["pack", "--dry-run", "--json"], { cwd: each.dir });

  if(packed.status !== 0) {
    problems.push(`${each.json.name}: npm pack failed: ${packed.stderr.trim().split("\n")[0]}`);
    continue;
  }

  const parsed = JSON.parse(packed.stdout);
  const info = Array.isArray(parsed) ? parsed[0] : Object.values(parsed)[0];
  const paths = info.files.map(file => file.path);
  const bad = paths.filter(path => /(^|\/)\.env[^/]*$|\.(pem|key|p12)$|\.test\.(mjs|ts)$/.test(path));

  each.size = info.size;
  each.count = paths.length;

  if(bad.length)
    problems.push(`${each.json.name}: the tarball would hold ${bad.slice(0, 3).join(", ")}.`);
}

console.log(`${ordered.length} packages at ${[...versions][0]}, in this order:\n`);

for(const each of ordered)
  console.log(`  ${each.json.name.padEnd(28)} ${String(each.count ?? "?").padStart(4)} files  ${((each.size ?? 0) / 1024).toFixed(1).padStart(7)} kB`);

if(problems.length) {
  console.error(`\n${problems.length} problem${problems.length == 1 ? "" : "s"}:\n${problems.map(problem => `  - ${problem}`).join("\n")}`);
  process.exit(1);
}

if(!publish) {
  console.log("\nNothing was published (a dry run). To publish: node scripts/publish.mjs --publish");
  process.exit(0);
}

// In GitHub Actions with `id-token: write`, npm signs in by trusted publishing (OIDC) when it publishes, so there is no login for `npm whoami` to see: a package that doesn't trust the workflow
// is refused by `npm publish` itself, with npm's own message. Anywhere else, someone has to be logged in.
const trusted = Boolean(process.env.ACTIONS_ID_TOKEN_REQUEST_URL) && !process.env.NODE_AUTH_TOKEN;
const who = trusted ? null : run("npm", ["whoami"]);

if(who && who.status !== 0) {
  console.error("\nYou're not logged in to npm: run `npm login` (or set NODE_AUTH_TOKEN), then this again.");
  process.exit(1);
}

console.log(trusted ? "\nPublishing by trusted publishing (this workflow's OIDC identity)…\n" : `\nPublishing as ${who.stdout.trim()}…\n`);

for(const each of ordered) {
  const spec = `${each.json.name}@${each.json.version}`;
  const there = run("npm", ["view", spec, "version"]);

  if(there.status === 0 && there.stdout.trim() == each.json.version) {
    console.log(`  skip ${spec} (already published)`);
    continue;
  }

  console.log(`  publish ${spec}`);

  const done = spawnSync("npm", ["publish", "--access", "public"], { cwd: each.dir, stdio: "inherit" });

  if(done.status !== 0) {
    console.error(`\n${spec} failed; the ones before it are published. Fix it and run this again: those are skipped.`);
    process.exit(1);
  }
}

console.log("\nAll published.");
