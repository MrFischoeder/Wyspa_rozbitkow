import { surveyArchipelago } from "./atlas";
import { renderGuide } from "./page";

/** Treść poradnika dla `vite.config.ts`. */
export const buildGuide = (version: string) => renderGuide(surveyArchipelago(), version);
