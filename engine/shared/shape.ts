// Describes what a content file must look like, and says in plain words what is wrong with one.
// The same description gives editors a JSON schema (`partysmith schema`), so the two never disagree.
export type Shape =
  | { kind: "text"; max?: number; has?: string; what?: string; optional?: true }
  | { kind: "number"; min: number; max: number; what?: string; optional?: true }
  | { kind: "yes"; what?: string; optional?: true }
  | { kind: "list"; of: Shape; min: number; max?: number; what?: string; optional?: true }
  | { kind: "object"; of: Record<string, Shape>; what?: string; optional?: true };

export const text = (o: { max?: number; has?: string; what?: string; optional?: true } = {}): Shape => ({ kind: "text", ...o });
export const number = (min: number, max: number, what?: string): Shape => ({ kind: "number", min, max, what });
/** true or false. */
export const yes = (what?: string): Shape => ({ kind: "yes", what });
/** `min` is what one evening of the game uses up; fewer lines repeat themselves. */
export const list = (of: Shape, min: number, o: { max?: number; what?: string } = {}): Shape => ({ kind: "list", of, min, ...o });
export const object = (of: Record<string, Shape>, what?: string): Shape => ({ kind: "object", of, what });

/** Problems as sentences, each with the place it is about. An empty list means the file is fine. */
export function problems(shape: Shape, x: unknown, at = ""): string[] {
  const here = at || "the file", hint = shape.what ? ` (${shape.what})` : "";
  if (x === undefined) return shape.optional ? [] : [`${here} is missing${hint}`];
  if (shape.kind === "text") {
    if (typeof x !== "string") return [`${here} must be text in quotes${hint}`];
    if (!x.trim()) return [`${here} is empty${hint}`];
    if (shape.max && x.length > shape.max) return [`${here} has ${x.length} characters, and only ${shape.max} fit on the screen: "${x.slice(0, 60)}"`];
    if (shape.has && !x.includes(shape.has)) return [`${here} needs "${shape.has}" somewhere${hint}: "${x.slice(0, 60)}"`];
    return [];
  }
  if (shape.kind === "yes") return typeof x === "boolean" ? [] : [`${here} must be true or false, without quotes${hint}`];
  if (shape.kind === "number") return typeof x === "number" && x >= shape.min && x <= shape.max ? [] : [`${here} must be a number from ${shape.min} to ${shape.max}${hint}`];
  if (shape.kind === "list") {
    if (!Array.isArray(x)) return [`${here} must be a list in [square brackets]${hint}`];
    const out = x.flatMap((v, i) => problems(shape.of, v, `${at ? at + ", " : ""}line ${i + 1}`));
    if (x.length < shape.min) out.push(`${here} has ${x.length} lines and needs at least ${shape.min}${hint}`);
    if (shape.max && x.length > shape.max) out.push(`${here} has ${x.length} lines, the most is ${shape.max}${hint}`);
    const seen = new Map<string, number>();
    x.forEach((v, i) => { const k = JSON.stringify(v).toLowerCase(); if (seen.has(k)) out.push(`${here}: line ${i + 1} repeats line ${seen.get(k)! + 1}: ${JSON.stringify(v).slice(0, 60)}`); else seen.set(k, i); });
    return out;
  }
  if (!x || typeof x !== "object" || Array.isArray(x)) return [`${here} must be an object in {curly brackets}${hint}`];
  const out = Object.entries(shape.of).flatMap(([k, s]) => problems(s, (x as any)[k], at ? `${at}, "${k}"` : `"${k}"`));
  for (const k of Object.keys(x)) if (!(k in shape.of) && k !== "$schema" && k !== "add") out.push(`${here} has an unknown field "${k}", expected ${Object.keys(shape.of).map((v) => `"${v}"`).join(", ")}`);
  return out;
}

export function jsonSchema(shape: Shape, top = true): object {
  const d = shape.what ? { description: shape.what } : {};
  if (shape.kind === "text") return { type: "string", minLength: 1, ...(shape.max ? { maxLength: shape.max } : {}), ...(shape.has ? { pattern: shape.has.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&") } : {}), ...d };
  if (shape.kind === "number") return { type: "number", minimum: shape.min, maximum: shape.max, ...d };
  if (shape.kind === "yes") return { type: "boolean", ...d };
  if (shape.kind === "list") return { type: "array", items: jsonSchema(shape.of, false), ...d };
  const extra = top ? { $schema: { type: "string" }, add: { type: "boolean", description: "true: your lines come first and ours follow. Without it your lists replace ours." } } : {};
  return { type: "object", properties: { ...extra, ...Object.fromEntries(Object.entries(shape.of).map(([k, s]) => [k, jsonSchema(s, false)])) }, ...(top ? {} : { required: Object.keys(shape.of).filter((k) => !shape.of[k].optional) }), additionalProperties: false, ...d };
}
