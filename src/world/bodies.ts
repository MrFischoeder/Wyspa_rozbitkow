import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import manFile from "../assets/rozbitek.glb?url";
import womanFile from "../assets/rozbitka.glb?url";
import type { LookId } from "../game/data/looks";
import { bodyOf } from "../models/looks";

/** Model ze szkieletem dla wybranej postaci. */
export const loadBody = (look: LookId) => new GLTFLoader().loadAsync(bodyOf(look) === "woman" ? womanFile : manFile);
