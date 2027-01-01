// Lets an event replace any file of the engine or of a game: an import that lands on our file goes to the event's copy instead.
// Import this before anything that may be replaced.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { EVENT_DIR, ROOT } from "./paths.ts";

const event = EVENT_DIR;
if (event) registerHooks({
  resolve(what, context, next) {
    // An event's own code may say `import ... from "partysmith/engine/..."`.
    const r = what.startsWith("partysmith/") ? { url: pathToFileURL(join(ROOT, what.slice(11))).href, shortCircuit: true } : next(what, context);
    if (!r.url.startsWith("file:")) return r;
    const path = relative(ROOT, fileURLToPath(r.url));
    if (path.startsWith("..") || path.startsWith("node_modules")) return r;
    const mine = join(event, path);
    // A replacement that imports the original gets the original, not itself.
    return existsSync(mine) && context.parentURL !== pathToFileURL(mine).href ? { ...r, url: pathToFileURL(mine).href } : r;
  },
});
