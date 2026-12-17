# Publishing Coven to npm

The 30 packages (`@coven-js/*`) are released together, at one version, under the MIT licence, as **public** packages. The way a version is cut and published is Mana's.

## Once: npm and GitHub

1. An npm account with **two-factor authentication**.
2. The organisation `coven-js` (npmjs.com → your avatar → *Add Organization*, the free plan: public packages cost nothing). A scope is the organisation's name, so `@coven-js/coven` can only be published by its members. **If the name is taken**, choose another and the scope is renamed everywhere in one pass (it's the string `@coven-js/`).
3. For CI, no token: npm trusts this repository's workflow itself ("trusted publishing", OIDC) and signs each version with its provenance. Once, from a terminal where you're logged in (`npm login`), run `node scripts/trust.mjs --apply` (without `--apply` it says what it would do; `--list` shows what's trusted): it runs `npm trust github` for each package, asking for your two-factor code. It needs the packages' `repository.url` to be the GitHub repository's (`wabisque/coven-framework`) and `ci.yml` to be the workflow. **A package npm has never seen can't be trusted yet**, so a new package's first version is published by hand (`node scripts/publish.mjs --publish`, below), then `trust.mjs` is run for it alone: `node scripts/trust.mjs --apply @coven-js/storage`. (`@coven-js/view`, new in 0.2.0, and `@coven-js/storage`, new in 0.4.0, are two.) Don't run it for the whole set again: every call is an account change, so npm wants a one-time code for each, which a token stored in `~/.npmrc` can't give (`EOTP`, with a notice about tokens that bypass 2FA), and the packages that already trust the workflow just fail.

## Each release

1. **On `main`.** CI runs only for `main`: a push to it and a pull request into it (so work on `staging` is tested by opening a pull request to `main`), and a tag publishes only if its commit is on `main`. So merge the branch into `main` first, check it out, and do the rest there; `npm run release` refuses on any other branch (`--allow-branch` for a rehearsal). The same holds for the installer's repository, coven-project.
2. In `CHANGELOG.md`, move what's under **Unreleased** under the new version, dated (`## [0.2.0] - 2026-12-01`), and commit it.
3. `npm run release -- 0.2.0` (add `--dry-run` to see it): every package's version, and their dependencies on each other, a commit, and the tag `v0.2.0`. It stops, changing nothing, if the working tree isn't clean or the changelog has no dated entry for the version.
4. `git push --follow-tags`. `.github/workflows/ci.yml` builds and tests (against a MySQL) and, for a tag, publishes by trusted publishing (no token; see *Once*, step 3).

**A published version can never be changed or reused** (npm allows unpublishing only within 72 hours, and the number is spent for good). A fix after publishing is a new version.

### The installer

`@coven-js/installer` (`coven new`, `coven add`, `coven upgrade`) is in the **coven-project** repository, released at the framework's version. It carries the framework's `CHANGELOG.md` and version, so it's released *after* the framework.

1. Once: `npm trust github @coven-js/installer --repo wabisque/coven-project --file ci.yml --allow-publish --yes` (from a terminal where you're logged in; it asks for your two-factor code), as `scripts/trust.mjs` does for the packages.
2. `npm run release -- 0.7.0` in the framework also sets the installer's `package.json` to 0.7.0 when coven-project is beside it (it says so; `--dry-run` says what it would do). Push the framework's tag, and wait for its CI to publish.
3. In coven-project: commit the installer's version (`Release 0.7.0`), tag it **annotated** — `git tag -a v0.7.0 -m "Release 0.7.0"`; `git push --follow-tags` pushes only annotated tags, so a plain `git tag v0.5.0` stays on your machine, and nothing publishes (0.5.0's did, for a while) — and `git push --follow-tags`. Check `git ls-remote --tags origin` shows it. `.github/workflows/ci.yml` there runs the installer's tests on Node 24 and 26 (with the framework checked out beside it, at the same tag) and publishes by trusted publishing. By hand: `cd installer && node scripts/publish.mjs` (a dry run: it refuses if the versions differ, the tarball lacks the starter, the kits or the changelog, or it holds a key or a test) and `node scripts/publish.mjs --publish`.

### A release with a new package in it (0.4.0 has `@coven-js/storage`)

(0.7.0 has no new package, as 0.6.0 and 0.5.0 had none, so it's only the four steps of *Each release*, then the installer.)

CI publishes by trusted publishing, which npm can't set up for a package it has never seen, so the new package goes first, by hand, and the rest by CI. From `main`, after `npm run release -- 0.4.0` (the commit and the tag are local until the last step):

```sh
npm run build                                   # builds every package
cd packages/storage && npm publish --access public && cd ../..     # asks for your 2FA code; its dependencies aren't on npm at 0.4.0 yet, which doesn't stop the publish
node scripts/trust.mjs --apply @coven-js/storage                   # npm asks for a one-time code in the browser
git push --follow-tags                          # CI publishes the other 29, and skips storage: it's there
```

Use `npm login` (not a stored token) for the first two, so npm can ask for the code. Then the installer, as above.

### By hand

```sh
npx tsc -b                          # build every package
node scripts/publish.mjs            # a dry run: checks everything, publishes nothing
npm login
node scripts/publish.mjs --publish  # in dependency order, asking for your 2FA code
```

`scripts/publish.mjs` refuses to go on if the versions differ, a dependency is a `file:` path, a package has no LICENSE or no build, or a tarball would hold a `.env`, a key or a test. A version already on the registry is skipped, so a run that stopped halfway can be run again; it's the script CI runs too.

## What has been checked

- Every package packs; all 28 (then) installed from their tarballs, as real copies with no links into the monorepo, into a clean copy of coven-project: it typechecks and its 330 tests pass.
- **0.4.0, from the real registry (2026-12-09):** `npx @coven-js/installer@0.4.0 new` made a project, `npm install` took `@coven-js/coven@0.4.0` and its `@coven-js/storage@0.4.0` from npm itself, and the project typechecked, migrated and passed its 42 tests. `.github/workflows/ci.yml` has run, on a pull request (MySQL service, Node 24 and 26) and on a tag, which published 29 packages by trusted publishing (`@coven-js/storage` was already there, published by hand).
- **0.5.0, from the real registry (2026-12-10):** all 30 packages on npm at 0.5.0, `latest` too (published by the tag's CI, no new package, so no first publish by hand). A project made with 0.4.0 and moved with `coven upgrade --to=0.5.0` installed 0.5.0 from npm, typechecked, migrated and passed its tests; `make:test`, `make:factory` (for a new table), `Gate.define` and `S3Driver` were all in the installed packages. Then `npx @coven-js/installer@0.5.0`: `new --with=files,backups --migrate` typechecked and passed its 45 tests; `add realtime,files,deployment` to a plain project (typecheck, 58 tests) gave the same files, `package.json` and `.env.example` lines as `new --with=realtime,files,deployment`. **The installer's tag was first a plain `git tag`**, which `git push --follow-tags` doesn't push: the commit reached `main` and nothing published until the tag was pushed by name. Tag it annotated (step 3 above). Not checked: an S3 disk against a real bucket (H74), and the packages' npm provenance.
- **0.7.0, from the real registry (2026-12-17):** all 30 packages on npm at 0.7.0, `latest` too, each with a provenance attestation and depending on the others' 0.7.0 only (published by the tag's CI, no new package; checked by asking the registry for each one). The registry took about five minutes to show all 30, `@coven-js/mail` last, though the publish job had already passed. `@coven-js/installer@0.7.0` is there too, `latest`, with provenance, after about three minutes: its tag was annotated and `git push --follow-tags` pushed it, and its CI published. `npx @coven-js/installer@0.7.0 new school --yes` made a project that installed `coven`, `auth`, `database`, `console` and `testing` at 0.7.0 from npm and typechecked. In it, an `api` token guard, `make:token-table` and a migration adding a nullable `school_id` and a `device` column with a default, then a project test through a route: `Token.create(user, "phone", { attributes: { school_id: 3, device: "iPhone" } })` came back in `Token.for(user)` with those attributes, a token made without them read `school_id` as `null` and `device` as `unknown`, `toJSON()` didn't carry them, and `user_id` as an attribute was refused. The project's 39 tests passed, and with the attribute write removed from the installed build the new test failed. **Not checked:** `coven upgrade` from 0.6.0 to 0.7.0, the composite foreign key from the token table in a generated project (the framework's own tests cover it), an upgrade of a project that has gone on from the starter, and an S3 disk. Two things to know: a first throwaway database setup was blocked by the permission classifier, because it dropped databases named `school` and `school_testing` on the machine, so this check used `coven_reg07` and its `_testing` twin, which didn't exist beforehand and were dropped after; and `Token.create()` outside a request fails (Auth answers for a request), as the guide says, which a first version of the project test ran into.
- **0.6.0, from the real registry (2026-12-15):** all 30 packages on npm at 0.6.0, `latest` too, each with a provenance attestation and depending on the others' 0.6.0 only (published by the tag's CI, no new package, so no first publish by hand; checked by asking the registry for each one). `@coven-js/installer@0.6.0` is there too, `latest`, with provenance: its tag was annotated this time and `git push --follow-tags` pushed it, and its CI published. `npx @coven-js/installer@0.6.0 new demo --yes` made a project that installed `@coven-js/coven`, `database` and `console` at 0.6.0 from npm and typechecked, and in it `make:model StudentSubject -pm` wrote a pivot model and its migration and `make:model Invoice -mcr` a model, a migration and a resource controller. **Then `coven upgrade`, from a project made by `npx @coven-js/installer@0.5.0 new school --yes`:** `npx @coven-js/installer@0.6.0 upgrade . --dry-run` said it would point `@coven-js/coven` and `@coven-js/testing` at `^0.6.0`, that nothing in the changelog asks an app to change and that it has what the starter has; the real one changed `package.json` and the lock file and nothing else, installed 0.6.0, and typechecked. In that project `make:model Student -m`, `Subject -m` and `StudentSubject -pm` migrated on MySQL (the pivot's foreign keys inferred), `db:types` wrote the tables, and a `using` relation typechecked against the published types (`.pivot` typed as `StudentSubject`); its own 39 tests passed, among them one added to attach, read, sync and detach through the pivot model. **Two things it showed:** typecheck fails right after `make:model` (`ModelTable`) until the migration has run and `db:types` has written the table's types, which wasn't compared with 0.5.0; and `npm test` needs its `_testing` database to exist. **Not checked:** an upgrade of a project that has gone on from the starter (one with its own code), and an S3 disk.
- **A new version appears on npm gradually.** `npm publish` and CI say it's published a few minutes before every package serves it: `npm view` or a `404` for a version just published isn't a failure, it's the registry catching up (0.4.0 took about ten minutes for all 30). Wait before installing from it, and before tagging the installer, which needs the framework's packages to be there.
