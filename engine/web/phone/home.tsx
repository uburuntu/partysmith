// The first page for people without a room: type the code from the screen, or open the big screen from here.
import { useState } from "react";
import { lang, setLang, t } from "../i18n.ts";
import { screens } from "../event.ts";
import { setup } from "../setup.ts";
import { Icon, Specks, spaced } from "../ui/common.tsx";
import { Name } from "../ui/name.tsx";

const LANGUAGES: Record<string, string> = { en: "English", ru: "Русский", sr: "Srpski", de: "Deutsch", fr: "Français", es: "Español", it: "Italiano", pt: "Português", pl: "Polski", uk: "Українська", tr: "Türkçe", nl: "Nederlands" };
export const languageName = (id: string) => LANGUAGES[id] ?? id.toUpperCase();

export function Home({ onCode, err }: { onCode: (c: string) => void; err?: string }) {
  const Own = screens.Home, [v, set] = useState("");
  if (Own) return <Own onCode={onCode} err={err} />;
  return (
    <main className="join home"><Specks n={18} />
      <h1 className="home-t"><Name /></h1>
      {setup.tagline && <p className="join-s">{setup.tagline}</p>}
      <label htmlFor="code">{t("Enter the code from the big screen")}</label>
      <input id="code" className="code" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={7} value={spaced(v)} placeholder="000 000"
        onChange={(e) => { const x = e.target.value.replace(/\D/g, "").slice(0, 6); set(x); if (x.length === 6) onCode(x); }} />
      {err && <p className="join-e" role="alert">{err}</p>}
      <div className="home-tv"><p>{t("No screen yet? Open this on a TV or a laptop:")}</p><a href="/tv"><Icon n="play" s={22} /> {location.host}/tv</a></div>
      {setup.langs.length > 1 && <p className="langs">{setup.langs.map((l) => <button type="button" key={l} lang={l} aria-pressed={l === lang()} className={l === lang() ? "on" : ""} onClick={() => void setLang(l)}>{languageName(l)}</button>)}</p>}
      {setup.privacy && <a className="badge" href={setup.privacy} target="_blank" rel="noreferrer">{t("Rules, privacy, report")}</a>}
      {setup.badge && <a className="badge" href="https://partysmith.app" target="_blank" rel="noreferrer">{t("Powered by Partysmith")}</a>}
    </main>
  );
}
