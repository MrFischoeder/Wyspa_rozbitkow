import { BufferAttribute, type BufferGeometry, type Material } from "three";
import { smoothstep } from "./noise";
import { PALMS } from "./finds";
import type { ItemKind } from "./fieldItems";
import type { Wind } from "./wind";

// Rośliny na wietrze. Każdy róg modelu wie, o ile metrów może się wychylić (`sway`), a resztę liczy karta graficzna, więc kołysanie nic nie dokłada do pracy telefonu przy układaniu mapy.

/** Jak się gnie: trawa od ziemi, drzewo dopiero od korony, palma samymi liśćmi, a liana zwisa z konara. */
type Way = "grass" | "tree" | "palm" | "hang";
/** Największe wychylenie czubka w burzy, w metrach. Przy ładnej pogodzie to około jednej trzeciej. */
const bends: Partial<Record<ItemKind | "bough" | "sprig", readonly [Way, number]>> = {
  palm: ["palm", 1.1], tree: ["tree", 0.75], mahogany: ["tree", 0.6], rubberTree: ["tree", 0.75], acacia: ["tree", 0.6], mangrove: ["tree", 0.5], copal: ["tree", 0.6], mangoTree: ["tree", 0.5], bananaPlant: ["tree", 0.6],
  bambooClump: ["grass", 0.8], reedBed: ["grass", 0.4], bulrush: ["grass", 0.35], wildCorn: ["grass", 0.3], grass: ["grass", 0.32], sprig: ["grass", 0.32], bush: ["grass", 0.2], berryBush: ["grass", 0.2], redBerryBush: ["grass", 0.2], wolfBerryBush: ["grass", 0.2],
  leafPlant: ["grass", 0.28], fiberPlant: ["grass", 0.32], flowers: ["grass", 0.16], guacoPlant: ["grass", 0.2], mintPatch: ["grass", 0.1], plantainPatch: ["grass", 0.08], wildPotato: ["grass", 0.12], pineapplePlant: ["grass", 0.08],
  bough: ["grass", 0.22], vine: ["hang", 0.45],
};
/** Czy ten rodzaj rzeczy porusza się na wietrze. */
export const sways = (kind: ItemKind): boolean => kind in bends;

/** Zapisuje w modelu, o ile wychyla się każdy róg. `look` to odmiana, bo palmy mają różną wysokość. */
export function bend(geometry: BufferGeometry, kind: ItemKind | "bough" | "sprig", look = 0): BufferGeometry {
  if (geometry.getAttribute("sway")) return geometry;
  const at = geometry.getAttribute("position"), sway = new Float32Array(at.count), [way, by] = bends[kind] ?? ["grass", 0];
  geometry.computeBoundingBox();
  const top = Math.max(0.05, geometry.boundingBox!.max.y), palm = PALMS[look % PALMS.length]!, crown = { x: palm.bend, y: palm.height, z: 0 };
  if (by > 0) for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    if (way === "grass") sway[i] = by * Math.max(0, y / top) ** 1.6;
    else if (way === "tree") sway[i] = by * smoothstep(top * 0.42, top, y);
    // Kokosy wiszą przy samym pniu, więc tam palma prawie się nie rusza.
    else if (way === "palm") sway[i] = by * smoothstep(crown.y * 0.35, crown.y * 0.6, y) * smoothstep(0.25, 2.4, Math.hypot(x - crown.x, z - crown.z));
    else sway[i] = by * smoothstep(top * 0.8, 0, y);
  }
  geometry.setAttribute("sway", new BufferAttribute(sway, 1));
  return geometry;
}

const uniforms = { /** Kierunek, siła i czas w sekundach. */ uWind: { value: [0, 1, 0, 0] } };
/** Ustawia wiatr dla wszystkich roślin naraz. */
export function setWind({ way, power, gust }: Wind, time: number): void { uniforms.uWind.value = [way.x, way.z, power * (0.6 + 0.8 * gust), time]; }

/** Materiał, którego rogi z `sway` wychylają się z wiatrem. Modele bez tego atrybutu stoją nieruchomo. */
export function swaying<T extends Material>(material: T): T {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute float sway; uniform vec4 uWind;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      if (sway > 0.0) {
        #ifdef USE_INSTANCING
          mat4 stand = modelMatrix * instanceMatrix;
        #else
          mat4 stand = modelMatrix;
        #endif
        vec3 spot = (stand * vec4(transformed, 1.0)).xyz;
        // Podmuch przechodzi po łące falą, a liście dodatkowo drżą, każdy trochę inaczej.
        float wave = 0.5 + 0.5 * sin(uWind.w * 1.35 - spot.x * 0.13 - spot.z * 0.09), shiver = sin(uWind.w * 3.9 + spot.x * 1.7 + spot.z * 1.3 + spot.y * 0.9);
        float push = uWind.z * sway * (0.3 + 0.55 * wave + 0.15 * shiver);
        vec3 off = vec3(uWind.x * push, (shiver * 0.16 - wave * 0.12) * uWind.z * sway, uWind.y * push);
        // Z metrów mapy na miary modelu, który bywa obrócony i powiększony.
        transformed += vec3(dot(stand[0].xyz, off) / dot(stand[0].xyz, stand[0].xyz), dot(stand[1].xyz, off) / dot(stand[1].xyz, stand[1].xyz), dot(stand[2].xyz, off) / dot(stand[2].xyz, stand[2].xyz));
      }`);
  };
  // Bez tego karta wzięłaby gotowy program zwykłego materiału z tą samą poprawką.
  material.customProgramCacheKey = () => `sway:${before.toString()}`;
  return material;
}
