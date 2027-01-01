// The name of the event in big letters, or the event's own logo.
import { screens } from "../event.ts";
import { setup } from "../setup.ts";
export function Name() { const Logo = screens.Logo; return Logo ? <Logo /> : <span className="evname">{setup.name}</span>; }
