import type { Material, WebGLProgramParametersWithUniforms } from "three";
import { GROTTO } from "./caveShape";
import { descents, DOORWAY, plans, TILE, type Interior } from "./interior";

// Dziura na schody. Teren, ruiny i skały nie mają otworów, więc tam, gdzie biegnie korytarz do podziemi, karta graficzna po prostu ich nie rysuje.

const uniforms = {
  /** Środek progu: x, wysokość podłogi, z. */
  uDoor: { value: [0, -9999, 0] },
  /** Sinus i cosinus kierunku drzwi oraz to, ile pod progiem jeszcze wycinać: na piramidzie do samego kamienia, a na ziemi mniej, żeby nie wyciąć gruntu. */
  uFacing: { value: [0, 1, 0] },
  /** Długość korytarza, o ile schodzi, wysokość przy drzwiach i na dole. */
  uShaft: { value: [1, 0, 0, 0] },
  /** 1 w jaskini: dziura jest owalem, a nie prostokątem. */
  uRound: { value: 0 },
};
const patched: Material[] = [];
const f = (value: number) => value.toFixed(3);

/** Materiał, w którym może powstać dziura. */
export function carvable<T extends Material>(material: T): T {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `varying vec3 vCarve;\n${shader.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      #ifdef CARVE
        vec4 carveAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          carveAt = instanceMatrix * carveAt;
        #endif
        vCarve = (modelMatrix * carveAt).xyz;
      #endif`);
    shader.fragmentShader = `varying vec3 vCarve; uniform vec3 uDoor; uniform vec3 uFacing; uniform vec4 uShaft; uniform float uRound;\n${shader.fragmentShader}`.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      #ifdef CARVE
        vec3 off = vCarve - uDoor;
        float inward = -(off.x * uFacing.x + off.z * uFacing.y), aside = abs(off.x * uFacing.y - off.z * uFacing.x);
        if (uRound > 0.5) {
          if (inward > -0.3 && inward < uShaft.x) {
            float fall = clamp((inward - 1.5) / (uShaft.x - 2.0), 0.0, 1.0), up = off.y + uShaft.y * fall, tall = mix(uShaft.z, uShaft.w, fall);
            float wide = ${f(GROTTO.mouth)} + ${f(GROTTO.inside - GROTTO.mouth)} * clamp(inward / ${f(GROTTO.taper)}, 0.0, 1.0) + max(0.0, -inward) * 0.35, high = up / tall - ${f(GROTTO.middle)};
            // Dziura jest prawie taka jak korytarz: przy większej wokół otworu byłoby widać czarne szpary.
            if (up > (inward > 0.9 ? -0.35 : uFacing.z) && length(vec2(aside / wide, high / (high > 0.0 ? ${f(1 - GROTTO.middle)} : ${f(GROTTO.low)}))) < (inward > 0.9 ? 1.07 : 1.0)) discard;
          }
        } else if (inward > -0.4 && inward < uShaft.x && aside < (inward < ${DOORWAY.depth.toFixed(2)} ? ${(DOORWAY.half + 0.03).toFixed(2)} : ${(TILE / 2 + 0.2).toFixed(2)})) {
          float down = clamp((inward - 1.5) / (uShaft.x - 2.0), 0.0, 1.0), above = off.y + uShaft.y * down;
          // Na samym progu zostaje grunt sprzed drzwi, a dalej wycinamy z zapasem.
          if (above > (inward > 0.9 ? -0.35 : uFacing.z) && above < mix(uShaft.z, uShaft.w, down) + (inward > 0.9 ? 0.3 : 0.0)) discard;
        }
      #endif`);
  };
  patched.push(material);
  return material;
}

/** Wycina korytarz tego wnętrza. Bez dziury materiały wracają do szybszej wersji. */
export function carve(interior: Interior | null): void {
  if (interior) {
    const { cells, drop, mouth } = descents[interior.kind], { door, spot } = interior;
    uniforms.uDoor.value = [door.x, interior.heightAt(door.x, door.z), door.z];
    uniforms.uFacing.value = [Math.sin(spot.turn), Math.cos(spot.turn), interior.kind === "temple" ? -0.09 : -0.04];
    uniforms.uRound.value = interior.kind === "cave" ? 1 : 0;
    uniforms.uShaft.value = [cells * TILE, drop, mouth, plans[interior.kind].height];
  }
  for (const material of patched) {
    const on = material.defines?.CARVE !== undefined;
    if (on === Boolean(interior)) continue;
    material.defines = { ...material.defines };
    if (interior) material.defines.CARVE = "";
    else delete material.defines.CARVE;
    material.needsUpdate = true;
  }
}
