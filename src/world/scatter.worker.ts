import { createLand, type Land } from "./field";
import { packItems, scatterField } from "./fieldItems";

// Proces w tle: rozstawia rzeczy na heksach, żeby gra ani na chwilę nie stawała.
let land: Land | null = null;
self.onmessage = ({ data: { seed, zone } }: MessageEvent<{ seed: number; zone: number }>) => {
  if (land?.seed !== seed) land = createLand(seed);
  const data = packItems(scatterField(land, zone));
  (self as unknown as { postMessage(message: unknown, transfer: Transferable[]): void }).postMessage({ zone, data }, [data.buffer]);
};
