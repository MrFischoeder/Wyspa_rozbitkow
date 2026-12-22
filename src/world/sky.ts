import { BackSide, BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, Points, PointsMaterial, SphereGeometry } from "three";
import { createRng } from "../game/rng";
import { merge, part, roughen } from "../models/mesh";
import { smoothstep } from "./noise";
import { palette } from "./palette";

/** Niebo i chmury. Całość podąża za kamerą, więc nigdy się do nich nie dochodzi. */
export function createSky(seed: number): { object: Group; /** Kolor nieba i to, jak mocno widać gwiazdy, od 0 do 1. */
  setTint(color: Color, dark: number): void } {
  const sky = new Group();
  const dome = new SphereGeometry(2400, 24, 20);
  const position = dome.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  const top = new Color(palette.skyTop), horizon = new Color(palette.skyHorizon), color = new Color();
  for (let i = 0; i < position.count; i++) color.copy(horizon).lerp(top, smoothstep(0, 1000, position.getY(i))).toArray(colors, i * 3);
  dome.setAttribute("color", new BufferAttribute(colors, 3));
  const air = new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false });
  sky.add(new Mesh(dome, air));

  const rng = createRng(seed + 9), material = new MeshLambertMaterial({ vertexColors: true, fog: false });
  const clouds = Array.from({ length: 11 }, (_, i) => {
    const angle = (i / 11) * Math.PI * 2 + rng() * 0.4, distance = 1200 + rng() * 500, y = 260 + rng() * 260;
    return Array.from({ length: 4 }, (_, p) => {
      const along = (p - 1.5) * 60;
      return part(roughen(new IcosahedronGeometry(1, 1), 0.1, i * 7 + p), palette.cloud, {
        at: [Math.cos(angle) * distance - Math.sin(angle) * along, y + rng() * 18, Math.sin(angle) * distance + Math.cos(angle) * along],
        rotate: [0, -angle, 0], scale: [50, 24 + rng() * 22, 60 + rng() * 30],
      });
    });
  }).flat();
  const mesh = new Mesh(merge(clouds), material);
  mesh.frustumCulled = false;
  sky.add(mesh);
  const stars = new Float32Array(260 * 3);
  for (let i = 0; i < stars.length; i += 3) {
    const angle = rng() * Math.PI * 2, height = 0.08 + rng() * 1.3, far = 2200;
    stars.set([Math.cos(angle) * Math.cos(height) * far, Math.sin(height) * far, Math.sin(angle) * Math.cos(height) * far], i);
  }
  const starry = new BufferGeometry(), shine = new PointsMaterial({ color: palette.cloud, size: 3, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false });
  starry.setAttribute("position", new BufferAttribute(stars, 3));
  const points = new Points(starry, shine);
  points.frustumCulled = false;
  sky.add(points);
  return { object: sky, setTint: (tint, dark) => {
    air.color.copy(tint);
    shine.opacity = dark * 0.9;
    points.visible = dark > 0.05;
  } };
}
