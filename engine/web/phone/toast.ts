let cur = "", timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
export function toast(t: string) { cur = t; clearTimeout(timer); timer = setTimeout(() => { cur = ""; subs.forEach((f) => f()); }, 3200); subs.forEach((f) => f()); }
export const toastText = () => cur;
export const onToast = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
