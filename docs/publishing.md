# Publishing Coven to npm

The 28 packages (`@coven-js/*`) are released together, at one version, under the MIT licence, as **public** packages. The way a version is cut and published is Mana's.

## Once: npm and GitHub

1. An npm account with **two-factor authentication**.
2. The organisation `coven-js` (npmjs.com → your avatar → *Add Organization*, the free plan: public packages cost nothing). A scope is the organisation's name, so `@coven-js/coven` can only be published by its members. **If the name is taken**, choose another and the scope is renamed everywhere in one pass (it's the string `@coven-js/`).
3. For CI, no token: npm trusts this repository's workflow itself ("trusted publishing", OIDC) and signs each version with its provenance. Once, from a terminal where you're logged in (`npm login`), run `node scripts/trust.mjs --apply` (without `--apply` it says what it would do; `--list` shows what's trusted): it runs `npm trust github` for each package, asking for your two-factor code. It needs the packages' `repository.url` to be the GitHub repository's (`wabisque/coven-framework`) and `ci.yml` to be the workflow. **A package npm has never seen can't be trusted yet**, so a new package's first version is published by hand (`node scripts/publish.mjs --publish`, below), then `trust.mjs` is run again. (`@coven-js/view`, new in 0.2.0, is one.)

## Each release

1. In `CHANGELOG.md`, move what's under **Unreleased** under the new version, dated (`## [0.2.0] - 2026-12-01`), and commit it.
2. `npm run release -- 0.2.0` (add `--dry-run` to see it): every package's version, and their dependencies on each other, a commit, and the tag `v0.2.0`. It stops, changing nothing, if the working tree isn't clean or the changelog has no dated entry for the version.
3. `git push --follow-tags`. `.github/workflows/ci.yml` builds and tests (against a MySQL) and, for a tag, publishes by trusted publishing (no token; see *Once*, step 3).

**A published version can never be changed or reused** (npm allows unpublishing only within 72 hours, and the number is spent for good). A fix after publishing is a new version.

### By hand

```sh
npx tsc -b                          # build every package
node scripts/publish.mjs            # a dry run: checks everything, publishes nothing
npm login
node scripts/publish.mjs --publish  # in dependency order, asking for your 2FA code
```

`scripts/publish.mjs` refuses to go on if the versions differ, a dependency is a `file:` path, a package has no LICENSE or no build, or a tarball would hold a `.env`, a key or a test. A version already on the registry is skipped, so a run that stopped halfway can be run again; it's the script CI runs too.

## What has been checked

- Every package packs; all 28 installed from their tarballs, as real copies with no links into the monorepo, into a clean copy of coven-project: it typechecks and its 330 tests pass.
- **Not checked:** `.github/workflows/ci.yml` has never run (its MySQL service and Node 24 and 26 are a reading of how the suites connect); nothing has been published, so the first `npm install` from the real registry is the first time npm's own resolution is used.
