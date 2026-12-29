// Keeps your world on this device, so closing the page never loses it.
import { Sim } from "./sim.ts";
import { OLD, OLD_AT } from "./land.ts";
const KEY = "bonefire-world";
export function store(sim: Sim, cam: { x: number; z: number; zoom: number; yaw?: number }) { try { localStorage.setItem(KEY, JSON.stringify({ cam, world: sim.save() })); return true; } catch { return false; } } // storage can be full or blocked
export function stored(): { sim: Sim; cam: { x: number; z: number; zoom: number; yaw?: number } } | undefined { try { const t = localStorage.getItem(KEY); if (!t) return; const d = JSON.parse(t); if (d.cam.x <= OLD && d.cam.z <= OLD) { d.cam.x += OLD_AT; d.cam.z += OLD_AT; } /* from before the land was endless */ return { sim: Sim.load(d.world), cam: d.cam }; } catch (e) { console.warn("The saved world could not be opened", e); return; } }
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ } }
