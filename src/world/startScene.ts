import {
  BufferAttribute, CircleGeometry, Color, DirectionalLight, FogExp2, HemisphereLight, Mesh,
  MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer,
} from "three";
import { createRng } from "../game/rng";

export interface StartScene {
  render(seconds: number): void;
  resize(width: number, height: number): void;
  stats(): { triangles: number; drawCalls: number };
}

const SKY = 0xf2b98a;

/** Tymczasowa wysepka na stronę startową. Właściwa wyspa z 25 stref powstanie w etapie 2. */
function createIslet(seed: number): Mesh {
  const rng = createRng(seed);
  const waves = Array.from({ length: 5 }, (_, i) => ({ k: i + 2, a: 0.3 / (i + 1.5), p: rng() * Math.PI * 2 }));
  const plane = new PlaneGeometry(12, 12, 44, 44).rotateX(-Math.PI / 2);
  const position = plane.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + (rng() - 0.5) * 0.12;
    const z = position.getZ(i) + (rng() - 0.5) * 0.12;
    const angle = Math.atan2(z, x);
    const shore = 4 + waves.reduce((sum, w) => sum + w.a * 2 * Math.sin(angle * w.k + w.p), 0);
    const inland = 1 - Math.hypot(x, z) / shore;
    const peak = 2.3 * Math.exp(-((x + 0.7) ** 2 + (z + 0.6) ** 2) / 1.5);
    const y = inland > 0 ? 0.12 + inland * 0.7 + peak * Math.min(1, inland * 2) + (rng() - 0.5) * 0.16 * Math.min(1, inland * 4) : inland * 2;
    position.setXYZ(i, x, y, z);
  }
  // Osobne wierzchołki dla każdego trójkąta: ostre krawędzie i jeden kolor na ściankę.
  const geometry = plane.toNonIndexed();
  const flat = geometry.getAttribute("position");
  const colors = new Float32Array(flat.count * 3);
  const sand = new Color(0xf0d49a), grass = new Color(0x6fa34a), jungle = new Color(0x3c7a45), rock = new Color(0x8a7f78);
  for (let i = 0; i < flat.count; i += 3) {
    const y = (flat.getY(i) + flat.getY(i + 1) + flat.getY(i + 2)) / 3;
    const base = y < 0.3 ? sand : y < 0.65 ? grass : y < 1.75 ? jungle : rock;
    const color = base.clone().multiplyScalar(0.92 + rng() * 0.16);
    for (let j = 0; j < 3; j++) color.toArray(colors, (i + j) * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
}

export function createStartScene(canvas: HTMLCanvasElement): StartScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const scene = new Scene();
  scene.background = new Color(SKY);
  const fog = new FogExp2(SKY, 0.028);
  scene.fog = fog;
  scene.add(new HemisphereLight(0xffe6cf, 0x4f7f8c, 1.7));
  const sun = new DirectionalLight(0xfff0d6, 2.6);
  sun.position.set(6, 7, 3);
  scene.add(sun);

  const islet = createIslet(7);
  const sea = new Mesh(new CircleGeometry(80, 48).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: 0x2f93a6 }));
  scene.add(islet, sea);

  const camera = new PerspectiveCamera(40, 1, 0.1, 200);
  return {
    render(seconds) {
      islet.rotation.y = seconds * 0.08;
      sea.position.y = Math.sin(seconds * 0.9) * 0.035;
      renderer.render(scene, camera);
    },
    resize(width, height) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Na wąskim ekranie odsuwamy kamerę, żeby cała wysepka mieściła się w kadrze.
      const distance = Math.max(13, 15 / camera.aspect);
      fog.density = 0.36 / distance;
      camera.position.set(0, distance * 0.42, distance * 0.9);
      camera.lookAt(0, 1.4, 0);
      camera.updateProjectionMatrix();
    },
    stats: () => ({ triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls }),
  };
}
