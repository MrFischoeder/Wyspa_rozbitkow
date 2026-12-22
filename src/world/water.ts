import { BufferAttribute, CircleGeometry, Color, Mesh, MeshLambertMaterial, PlaneGeometry, type BufferGeometry } from "three";
import { zones } from "../game/data/zones";
import { smoothstep } from "./noise";
import { palette } from "./palette";
import { HALF_DEPTH, HALF_WIDTH, type Terrain } from "./terrain";

/** Wspólny zegar wody dla wszystkich shaderów. */
export const waterTime = { value: 0 };

export function createSea(terrain: Terrain): Mesh {
  const segments = 110, near = Math.max(HALF_WIDTH, HALF_DEPTH) + 14, far = 420;
  // Gęsta siatka przy wyspie, coraz rzadsza w stronę horyzontu.
  const spread = (u: number) => u * near + u ** 9 * (far - near);
  const plane = new PlaneGeometry(2, 2, segments, segments).rotateX(-Math.PI / 2);
  const position = plane.getAttribute("position");
  const colors = new Float32Array(position.count * 3), depths = new Float32Array(position.count);
  const deep = new Color(palette.seaDeep), mid = new Color(palette.seaMid), shallow = new Color(palette.seaShallow), color = new Color();
  for (let i = 0; i < position.count; i++) {
    const x = spread(position.getX(i)), z = spread(position.getZ(i));
    position.setXYZ(i, x, 0, z);
    const open = -terrain.inlandAt(x, z);
    const depth = -terrain.heightAt(x, z);
    color.copy(shallow).lerp(mid, Math.min(1, Math.max(0, depth / 2.4))).lerp(deep, Math.min(1, Math.max(0, (open - 4) / 16)));
    color.toArray(colors, i * 3);
    const mud = terrain.weightsAt(x, z).reduce((sum, w, zone) => sum + (zones[zone]!.biome === "mangrove" ? w : 0), 0);
    // W namorzynach woda jest płytka i spokojna, więc bez piany.
    depths[i] = depth + smoothstep(0.15, 0.55, mud) * 3;
  }
  plane.setAttribute("color", new BufferAttribute(colors, 3));
  plane.setAttribute("depth", new BufferAttribute(depths, 1));
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterTime;
    shader.vertexShader = `uniform float uTime; attribute float depth; varying float vDepth;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vDepth = depth;
      transformed.y += (sin(position.x * 0.55 + uTime * 0.9) + sin(position.z * 0.7 + position.x * 0.2 - uTime * 0.7)) * 0.07;`,
    );
    shader.fragmentShader = `uniform float uTime; varying float vDepth;\n${shader.fragmentShader}`.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float edge = 0.17 + 0.09 * sin(uTime * 1.1);
      float wave = 0.75 + 0.3 * sin(uTime * 0.55);
      float foam = max(1.0 - smoothstep(edge, edge + 0.05, vDepth), 0.45 * (1.0 - smoothstep(0.03, 0.07, abs(vDepth - wave))));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), foam * 0.85);
      // Przy brzegu widać dno, głębiej woda jest nieprzejrzysta.
      diffuseColor.a = mix(0.8, 1.0, smoothstep(0.3, 1.5, vDepth));`,
    );
  };
  const sea = new Mesh(plane, material);
  sea.receiveShadow = true;
  return sea;
}

export function createPoolMesh(radius: number): Mesh {
  return new Mesh(new CircleGeometry(radius, 14).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: palette.freshWater, transparent: true, opacity: 0.86 }));
}

/** Płynąca woda: białe smugi suną wzdłuż współrzędnej `flow`, czyli w dół wodospadu albo strumienia. */
export function createFlowMaterial(speed: number): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ color: palette.freshWater, emissive: palette.freshWater, emissiveIntensity: 0.25 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterTime;
    shader.vertexShader = `attribute vec2 flow; varying vec2 vFlow;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlow = flow;");
    shader.fragmentShader = `uniform float uTime; varying vec2 vFlow;\n${shader.fragmentShader}`.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float lane = floor(vFlow.x * 11.0);
      float streak = step(0.55 + 0.3 * fract(sin(lane * 7.31) * 91.7), fract(vFlow.y * 0.2 - uTime * ${speed.toFixed(2)} + fract(sin(lane * 12.99) * 43.7)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), streak * 0.6);`,
    );
  };
  material.customProgramCacheKey = () => `flow-${speed}`;
  return material;
}

/** Dodaje do wstęgi współrzędne przepływu: x w poprzek (0-1), y wzdłuż. */
export function withFlow(geometry: BufferGeometry, flow: (index: number) => [number, number]): BufferGeometry {
  const count = geometry.getAttribute("position").count;
  geometry.setAttribute("flow", new BufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => flow(i)).flat()), 2));
  return geometry;
}
