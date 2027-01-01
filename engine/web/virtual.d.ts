// Modules the build puts together from the folders games/ and public/ (tools: engine/build.ts).
declare module "virtual:tv" { import type { GameProps } from "./ui/common.tsx"; import type { ComponentType } from "react"; export const TV: Record<string, ComponentType<GameProps>>; }
declare module "virtual:phone" { import type { GameProps } from "./ui/common.tsx"; import type { ComponentType } from "react"; export const PHONE: Record<string, ComponentType<GameProps>>; }
declare module "virtual:sounds" { /** Name → addresses of its takes. */ export const MUSIC: Record<string, string[]>; export const SFX: Record<string, string[]>; }
declare module "virtual:event" { import type { EventScreens } from "./event.ts"; const screens: EventScreens; export default screens; }
