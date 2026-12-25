import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import manFile from "../assets/rozbitek.glb?url";
import womanFile from "../assets/rozbitka.glb?url";
import type { LookId } from "../game/data/looks";
import { bodyOf } from "../models/looks";

/** Model ze szkieletem dla wybranej postaci. Przy słabym zasięgu próbuje jeszcze raz. */
export const loadBody = (look: LookId) => {
  const file = bodyOf(look) === "woman" ? womanFile : manFile, load = () => new GLTFLoader().loadAsync(file);
  return load().catch(load);
};

/** Pobiera oba modele do pamięci przeglądarki, gdy gracz jeszcze wybiera postać. */
export const fetchBodies = () => { for (const file of [manFile, womanFile]) void fetch(file).then((answer) => answer.blob()).catch(() => { /* Model pobierze się po wyborze. */ }); };
