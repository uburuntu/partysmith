// partysmith dev: the server with fresh screens, started again after every change. Rooms survive, they are in the database.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, watch } from "node:fs";
import { join } from "node:path";
import { EVENT_DIR, ROOT } from "../server/paths.ts";

const OURS = ["node_modules", "data", "dist", ".git", "tmp"];
export function dev(): void {
  const bin = join(ROOT, "bin/partysmith.js"), env = { ...process.env, DIST_DIR: process.env.DIST_DIR ?? "dist" };
  let server: ChildProcess | null = null, timer: NodeJS.Timeout | undefined, busy = false, again = false;
  const run = (what: string) => spawn(process.execPath, [bin, what], { stdio: "inherit", env: what === "start" ? { ...env, NO_BUILD: "1" } : env });
  const restart = async () => {
    if (busy) { again = true; return; }
    busy = true;
    // A mistake in the code leaves the last good version running.
    const ok = await new Promise((f) => run("build").on("exit", (code) => f(code === 0)));
    if (ok) { const old = server; if (old && old.exitCode === null) await new Promise((f) => { old.on("exit", f); old.kill("SIGTERM"); }); server = run("start"); }
    busy = false;
    if (again) { again = false; void restart(); }
  };
  const dirs = [EVENT_DIR, ...(ROOT.includes("node_modules") ? [] : [join(ROOT, "engine"), join(ROOT, "games")])].filter((d): d is string => !!d && existsSync(d));
  for (const dir of dirs) watch(dir, { recursive: true }, (_, f) => { if (f && OURS.includes(f.split(/[\\/]/)[0])) return; clearTimeout(timer); timer = setTimeout(restart, 250); });
  process.on("SIGINT", () => { server?.kill("SIGTERM"); process.exit(0); });
  void restart();
}
