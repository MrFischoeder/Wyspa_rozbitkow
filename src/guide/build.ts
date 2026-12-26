import { placeGuideIslands, surveyArchipelago, type Atlas } from "./atlas";
import { renderGuide } from "./page";

/** Policzony archipelag nie ma w sobie tekstów, więc wystarcza jeden dla obu języków. */
const shared = globalThis as { atlas?: Atlas };
/** Treść poradnika dla `vite.config.ts`. */
export function buildGuide(version: string): string {
  shared.atlas ??= surveyArchipelago();
  placeGuideIslands();
  return renderGuide(shared.atlas, version);
}
