// What browsers of 2018 and 2019 don't have yet, for TVs that never get a new one. The build puts this file in front of every screen.
const add = (of: object, name: string, value: unknown) => { if (!(name in of)) Object.defineProperty(of, name, { value, configurable: true, writable: true }); };
add(Array.prototype, "flat", function (this: unknown[]) { return ([] as unknown[]).concat(...(this as any)); });
add(Array.prototype, "flatMap", function (this: unknown[], f: (x: unknown, i: number, all: unknown[]) => unknown) { return ([] as unknown[]).concat(...(this.map((x, i) => f(x, i, this)) as any)); });
add(Object, "fromEntries", (all: Iterable<[string, unknown]>) => { const o: Record<string, unknown> = {}; for (const [k, v] of all) o[k] = v; return o; });
add(String.prototype, "matchAll", function (this: string, re: RegExp) { const r = new RegExp(re.source, re.flags), out: RegExpExecArray[] = []; for (let m; (m = r.exec(this)); ) { out.push(m); if (!m[0]) r.lastIndex++; } return out; });
