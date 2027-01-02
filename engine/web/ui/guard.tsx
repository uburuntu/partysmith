// Last line of defence on a TV nobody wants to debug at midnight: report the error, reload the page.
import { t } from "../i18n.ts";
import { Component } from "react";
import type { ReactNode } from "react";
import { API } from "../net.ts";

let sent = 0;
export function report(where: string, e: unknown) {
  if (sent++ > 4) return;
  const m = e instanceof Error ? `${e.message}\n${(e.stack ?? "").slice(0, 900)}` : String(e);
  try { void fetch(API + "/api/oops", { method: "POST", body: JSON.stringify({ where, m, ua: navigator.userAgent }), keepalive: true }).catch(() => {}); } catch { /* nothing left to try */ }
}
class Guard extends Component<{ where: string; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e: unknown) {
    report(this.props.where, e);
    // At most one reload every 20 s, so a permanent fault doesn't flicker.
    let last = 0; try { last = Number(sessionStorage.getItem("party.re")); sessionStorage.setItem("party.re", String(Date.now())); } catch { /* fine */ }
    setTimeout(() => location.reload(), Date.now() - last > 20_000 ? 1200 : 20_000);
  }
  render() { return this.state.bad ? <div className="oops"><h1>{t("One second")}</h1><p>{t("Fixing it and coming right back. Your seat and points are safe")}</p><button onClick={() => location.reload()}>{t("Reload")}</button></div> : this.props.children; }
}
export function guard(where: string, root: () => { render(n: ReactNode): void }, app: ReactNode) {
  addEventListener("error", (e) => { if (e.error) report(where, e.error); });
  addEventListener("unhandledrejection", (e) => report(where, e.reason));
  addEventListener("dragstart", (e) => { if (e.target instanceof HTMLImageElement) e.preventDefault(); }); // a picture that comes off the page looks broken
  root().render(<Guard where={where}>{app}</Guard>);
}
