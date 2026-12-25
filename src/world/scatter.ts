import { currentLayout } from "../game/data/zones";
import type { Land } from "./field";
import { packItems, scatterField, unpackItems, type FieldItem } from "./fieldItems";

/** Rozstawia rzeczy na podanych heksach, po kolei, w procesach w tle. Gdy przeglądarka ich nie ma, liczy po jednym heksie między klatkami. */
export function scatterAll(land: Land, zones: readonly number[], done: (zone: number, items: FieldItem[]) => void): void {
  const left = [...zones], waiting = new Set(zones);
  const finish = (zone: number, data: Float32Array) => { if (waiting.delete(zone)) done(zone, unpackItems(zone, data)); };
  let slow = false;
  const alone = () => {
    if (slow) return;
    slow = true;
    const next = () => {
      const [zone] = waiting;
      if (zone === undefined) return;
      finish(zone, packItems(scatterField(land, zone)));
      setTimeout(next, 30);
    };
    next();
  };
  if (typeof Worker === "undefined") return alone();
  const count = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1), left.length);
  for (let i = 0; i < count; i++) {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./scatter.worker.ts", import.meta.url), { type: "module" });
    } catch {
      return alone();
    }
    const ask = () => { const zone = left.shift(); if (zone === undefined) worker.terminate(); else worker.postMessage({ seed: land.seed, zone, layout: currentLayout() }); };
    worker.onmessage = ({ data }: MessageEvent<{ zone: number; data: Float32Array }>) => { ask(); finish(data.zone, data.data); };
    worker.onerror = () => { worker.terminate(); alone(); };
    ask();
  }
}
