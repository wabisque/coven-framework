# Hex — Architecture

_Last updated: 2026-11-16_

How Hex's code is laid out today, piece by piece. Why each piece is the way it is lives in the [decision log](decisions.md); what's next is in the [roadmap](roadmap.md).

Hex's earlier code was removed on 2026-06-07 and stays in the repository's history. What's here is the core's step 1: the container and the application (H1). Step 2, `@hex-js/http` (H2), is planned in the [decision log](decisions.md#h2--requests-and-responses), and is described here once it's built.

## The repository
- **npm workspaces** (H0, as amended) — `packages/container`, `packages/foundation` and `packages/hex`, published under `@hex-js` at one version, and `testing/` (`@hex-js/testing`, never published), which gives the suites `check()`, as Mana's does. Each package has its own `package.json`, `src/`, `tests/` and composite `tsconfig.json`; the root's `tsconfig.json` references them all, and `tsc -b` builds each into its `build/`, after the packages it imports. `tsconfig.base.json` holds the options they share: strict, `noUncheckedIndexedAccess`, Node's module resolution and Node's types, no DOM.
- **Inside a package** — a folder per area (`src/container/`, `src/foundation/`), whose `index.ts` exports its classes and declares its types; module-level helpers in `src/internal/`; functions it exports in `src/utilities/`. The package's own files import each other by its `#` aliases (`#container`, `#container/Container`, `#internal/container`), mapped in its `package.json` to `build/`; other packages by name. A package exports its root, and `./internal/*` where it has helpers another package may need.
- **Scripts** — `npm run build` (`tsc -b`, after clearing every `build/`); `npm test` builds, type-checks each package's `tests/types.ts` (`tsc -p packages/<name>/tests`, whose `@ts-expect-error`s must each be an error), then runs `packages/*/tests/**/*.test.mjs` with Node's test runner.

## The container (`@hex-js/container`, H1)
- **`Container`** (`src/container/Container.ts`) — bindings in a map by their key: a class (`abstract new (...args: never[]) => T`) or a `BindingKey<T>` from `bindingKey()` (`src/utilities/container.ts`), an object whose type carries `T`. A binding (`Binding`, `src/internal/container.ts`) is a factory with a lifetime — `transient` (`bind()`), `singleton`, `scoped` — or a value (`instance()`). `make()` looks for the key here, then in the containers this one is a scope of, and makes it: a transient value by this container; a singleton by the container it's bound in, which keeps it; a scoped value by this container, which keeps it, and only in a scope. What's kept is in a second map (`Made`). The predicates `bindingOf()` and `madeOf()` give what's found under a key that key's type: each map only holds an entry under the key it was given with.
- **Scopes** — `scope()` gives a new container whose `parent` is this one and which shares its `resolving` list. That list holds the keys being made, outermost first, across a container and its scopes, so a key asked for while it's being made is reported as a cycle; `make()` is synchronous, so one request's making never interleaves with another's.
- **`ContainerError`** — what `make()` throws when it can't make something; a factory's own errors pass through as they are.

## The application (`@hex-js/foundation`, H1)
- **`Application`** (`src/foundation/Application.ts`) extends `Container`, bound in itself to `Application` and `Container`. `new Application({ basePath, providers })` registers the providers in order. `register(Provider)` makes the provider with the app, keeps it and calls its `register()`, giving it back (the one already registered, if it was); it refuses once booting has begun. `boot()` boots the providers in order, awaiting each, once — the same promise each time — and `booted` says when it's done. `terminating(callback)` and `terminate()` run what's to run when the app stops, in order.
- **`ServiceProvider`** (`src/foundation/ServiceProvider.ts`) — abstract, holding the app as `this.app`; `register()` and `boot()` do nothing unless overridden.

## The package an app installs (`@hex-js/hex`)
`src/index.ts` exports everything `@hex-js/container` and `@hex-js/foundation` do. Its suite checks the exports, and that every package is at one version, depending on the others at it, on Node 22 or later.
