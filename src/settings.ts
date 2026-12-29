// What the player can change. Saved on this device.
const KEY = "bonefire-settings";
export const settings = { sound: 70, nature: 50, music: 45, scroll: 100, edge: true, shake: true, calm: matchMedia("(prefers-reduced-motion: reduce)").matches };
try { const old = JSON.parse(localStorage.getItem(KEY) ?? "{}"); for (const k of Object.keys(settings) as (keyof typeof settings)[]) if (typeof old?.[k] === typeof settings[k]) Object.assign(settings, { [k]: old[k] }); } catch { /* storage can be blocked: the defaults still work */ }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* same here */ } }
