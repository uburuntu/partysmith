// Where phones on the same Wi-Fi find this computer. The TV page is often opened as "localhost", which means nothing to a phone.
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { PORT } from "./config.ts";

const VIRTUAL = /^(docker|br-|veth|utun|tun|tap|vmnet|vEthernet|bridge|awdl|llw|lo|anpi|virbr|zt|tailscale|wg)/i;
const rank = (ip: string) => (/^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : /^169\.254\./.test(ip) ? 9 : 5);
/** Inside a container our own address is not the computer's, so it has to be told: ADDRESS=http://192.168.1.20:8787 */
export const boxed = existsSync("/.dockerenv");
/** Addresses for the phones, the likeliest first. Asked every time: a laptop changes networks. */
export function addresses(): string[] {
  if (process.env.ADDRESS) return process.env.ADDRESS.split(",").map((a) => a.trim().replace(/\/$/, "")).filter(Boolean);
  if (boxed) return [];
  return Object.entries(networkInterfaces()).filter(([name]) => !VIRTUAL.test(name))
    .flatMap(([, all]) => (all ?? []).filter((a) => a.family === "IPv4" && !a.internal).map((a) => a.address))
    .sort((a, b) => rank(a) - rank(b)).map((ip) => `http://${ip}:${PORT}`);
}
