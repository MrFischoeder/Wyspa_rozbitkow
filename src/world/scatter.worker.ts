import { placeIslands, type Layout } from "../game/data/zones";
import { createLand, type Land } from "./field";
import { packItems, scatterField } from "./fieldItems";

// Proces w tle: rozstawia rzeczy na heksach, żeby gra ani na chwilę nie stawała.
let land: Land | null = null;
self.onmessage = ({ data: { seed, zone, layout } }: MessageEvent<{ seed: number; zone: number; layout: Layout | null }>) => {
  // Jeden proces zawsze pracuje dla jednego świata.
  if (land?.seed !== seed) { placeIslands(layout); land = createLand(seed); }
  const data = packItems(scatterField(land, zone));
  (self as unknown as { postMessage(message: unknown, transfer: Transferable[]): void }).postMessage({ zone, data }, [data.buffer]);
};
