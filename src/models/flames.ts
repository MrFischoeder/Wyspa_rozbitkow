import { type BufferGeometry, BufferAttribute, MeshBasicMaterial } from "three";
import { meshy } from "./meshy";

// Płomienie z Meshy: duży na ognisko i smukły na pochodnię. Sam model się nie rusza, język ognia wygina shader: im wyżej, tym mocniej.

/** Zapisuje każdemu rogowi, jak wysoko jest w płomieniu, od 0 do 1. */
function licking(geometry: BufferGeometry, height: number): BufferGeometry {
  const at = geometry.getAttribute("position"), lick = new Float32Array(at.count);
  for (let i = 0; i < at.count; i++) lick[i] = Math.min(1, Math.max(0, at.getY(i) / height));
  geometry.setAttribute("lick", new BufferAttribute(lick, 1));
  return geometry;
}
/** Ogień w ognisku. Jest szerszy niż w projekcie, żeby obejmował patyki. */
export const createFlames = (): BufferGeometry => licking(meshy("campFlame").scale(1.35, 1.05, 1.35), 1.05).translate(0, 0.12, 0);
/** Ogień na czubku pochodni, pionowo i od zera w górę. */
export const createTorchFlame = (): BufferGeometry => licking(meshy("torchFlame").scale(0.62, 0.52, 0.62), 0.52);

const time = { value: 0 };
/** Świecący materiał płomieni. Zegar jest wspólny, a gdy ktoś nie chce ruchu na ekranie, ogień stoi. */
export function flameMaterial(fog = true): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ vertexColors: true, fog });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.burning = time;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float lick;\nuniform float burning;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 root = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float beat = burning * 7.0 + root.x + root.z - lick * 4.0, sway = lick * lick * 0.09;
        transformed.x += (sin(beat) + sin(beat * 1.7 + position.z * 6.0) * 0.6) * sway;
        transformed.z += (cos(beat * 0.8) + sin(beat * 1.3 + position.x * 6.0) * 0.6) * sway;
        transformed.y += sin(beat * 1.9 + position.x * 9.0) * lick * 0.05;`);
  };
  return material;
}
/** Przesuwa zegar płomieni, raz na klatkę. */
export const stirFlames = (now: number): void => { time.value = now; };
