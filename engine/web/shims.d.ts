declare module "*.css";
declare module "react-dom/client" {
  import type { ReactNode } from "react";
  export function createRoot(el: Element): { render(node: ReactNode): void; unmount(): void };
}
declare module "react-dom" {
  import type { ReactNode, ReactPortal } from "react";
  export function createPortal(node: ReactNode, el: Element): ReactPortal;
  export function flushSync<T>(fn: () => T): T;
}
declare module "*/vendor/qrcode.js" {
  const qrcode: (type: number, level: string) => { addData(s: string): void; make(): void; getModuleCount(): number; isDark(r: number, c: number): boolean };
  export default qrcode;
}
