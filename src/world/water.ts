import { BufferAttribute, CircleGeometry, Color, Mesh, MeshLambertMaterial, PlaneGeometry } from "three";
import { HALF, POND, type Field } from "./field";
import { palette } from "./palette";

/** Wspólny zegar wody dla wszystkich shaderów. */
export const waterTime = { value: 0 };

export function createSea(field: Field): Mesh {
  const segments = 110, near = HALF, far = 2600;
  // Gęsta siatka przy wyspie, coraz rzadsza w stronę horyzontu.
  const spread = (u: number) => u * near + u ** 9 * (far - near);
  const plane = new PlaneGeometry(2, 2, segments, segments).rotateX(-Math.PI / 2);
  const position = plane.getAttribute("position");
  const colors = new Float32Array(position.count * 3), depths = new Float32Array(position.count);
  const deep = new Color(palette.seaDeep), mid = new Color(palette.seaMid), shallow = new Color(palette.seaShallow), color = new Color();
  for (let i = 0; i < position.count; i++) {
    const x = spread(position.getX(i)), z = spread(position.getZ(i));
    position.setXYZ(i, x, 0, z);
    const depth = Math.abs(x) < HALF && Math.abs(z) < HALF ? -field.heightAt(x, z) : 9;
    color.copy(shallow).lerp(mid, Math.min(1, Math.max(0, depth / 3))).lerp(deep, Math.min(1, Math.max(0, (depth - 3) / 6)));
    color.toArray(colors, i * 3);
    depths[i] = depth;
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
      transformed.y += (sin(position.x * 0.16 + uTime * 0.9) + sin(position.z * 0.2 + position.x * 0.06 - uTime * 0.7)) * 0.07;`,
    );
    shader.fragmentShader = `uniform float uTime; varying float vDepth;\n${shader.fragmentShader}`.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float edge = 0.17 + 0.09 * sin(uTime * 1.1);
      float wave = 0.75 + 0.3 * sin(uTime * 0.55);
      float foam = max(1.0 - smoothstep(edge, edge + 0.05, vDepth), 0.45 * (1.0 - smoothstep(0.03, 0.07, abs(vDepth - wave))));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), foam * 0.85);
      // Przy brzegu widać dno, głębiej woda jest nieprzejrzysta.
      diffuseColor.a = mix(0.72, 1.0, smoothstep(0.3, 2.2, vDepth));`,
    );
  };
  const sea = new Mesh(plane, material);
  sea.receiveShadow = true;
  return sea;
}

export function createPond({ x, z }: { x: number; z: number }): Mesh {
  // Tafla sięga pod brzeg, więc jej krawędź wyznacza teren.
  const pond = new Mesh(new CircleGeometry(POND.radius + 6, 32).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: palette.pond, transparent: true, opacity: 0.78 }));
  pond.position.set(x, POND.level, z);
  return pond;
}
