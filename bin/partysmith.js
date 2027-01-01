#!/usr/bin/env node
// Node runs TypeScript by itself, except inside node_modules, which is where this package lives once installed. So types are stripped here.
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [major] = process.versions.node.split(".").map(Number);
if (major < 24) { console.error(`Partysmith needs Node 24 or newer, this is ${process.version}. Get it from https://nodejs.org`); process.exit(1); }
const warn = process.emitWarning;
process.emitWarning = (w, ...rest) => { if (!/stripTypeScriptTypes|Type Stripping|SQLite/i.test(String(w?.message ?? w))) warn.call(process, w, ...rest); };
registerHooks({
  load(url, context, next) {
    if (!url.startsWith("file:") || !/\/node_modules\/.*\.ts$/.test(url)) return next(url, context);
    return { format: "module", shortCircuit: true, source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), "utf8")) };
  },
});
await import("../engine/cli/index.ts");
