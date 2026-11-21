// @hex-js/hex: all of Hex an app needs, gathered from the packages it's made of.
import { readFileSync } from "node:fs";

import { check } from "@hex-js/testing/check";

const hex = await import("@hex-js/hex");
const container = await import("@hex-js/container");
const foundation = await import("@hex-js/foundation");
const http = await import("@hex-js/http");

const names = Object.keys(hex).sort();
check("its exports: every package's", names.join() == "Application,Container,ContainerError,HttpException,HttpKernel,Request,Response,ServiceProvider,bindingKey,serve", names.join());
check("…the same values, not copies", hex.Container === container.Container && hex.Application === foundation.Application && hex.Request === http.Request);

// The packages are released together, at one version, each depending on the others at it.
const read = name => JSON.parse(readFileSync(new URL(`../../${name}/package.json`, import.meta.url), "utf8"));
const packages = ["container", "foundation", "http", "hex"].map(read);
const version = packages[0].version;
check("every package at one version, and depending on the others at it", packages.every(pkg => pkg.version == version && Object.entries(pkg.dependencies ?? {}).every(([name, at]) => !name.startsWith("@hex-js/") || at == version)), packages.map(pkg => `${pkg.name}@${pkg.version}`).join());
check("…on Node 22 or later", packages.every(pkg => pkg.engines.node == ">=22"));
