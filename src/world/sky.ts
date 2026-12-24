import { PlaneGeometry, ShaderMaterial, Vector3, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, Points, PointsMaterial, SphereGeometry } from "three";
import { createRng } from "../game/rng";
import { merge, part, roughen } from "../models/mesh";
import { moonLit } from "../game/moon";
import type { Daylight, Way } from "./daylight";
import { smoothstep } from "./noise";
import { palette } from "./palette";

const FLAT = "varying vec2 at; void main() { at = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
/** Kanciasta tarcza jak cała grafika, a wokół niej poświata. */
const SUN_LOOK = `varying vec2 at; uniform vec3 tone; uniform float power;
  void main() {
    float r = length(at), side = 6.2832 / 14.0, turn = mod(atan(at.y, at.x), side) - side * 0.5, disc = smoothstep(0.285, 0.275, r * cos(turn));
    float halo = pow(max(0.0, 1.0 - r), 2.6) * 0.75;
    gl_FragColor = vec4(mix(tone, vec3(1.0, 0.98, 0.88), disc * 0.45), max(disc, halo) * power);
    #include <colorspace_fragment>
  }`;
/** Prawdziwa kula oświetlona z jednej strony, więc faza wychodzi sama. Ciemne plamy to morza. */
const MOON_LOOK = `varying vec2 at; uniform vec3 glow; uniform float power; uniform float dark;
  float spot(vec2 p, vec2 c, float s) { return smoothstep(s, s * 0.8, length(p - c)); }
  void main() {
    float r = length(at) / 0.62, disc = smoothstep(1.0, 0.975, r);
    vec2 p = at / 0.62;
    vec3 face = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
    float lit = smoothstep(-0.04, 0.2, dot(face, glow));
    float seas = max(max(spot(p, vec2(-0.32, 0.34), 0.34), spot(p, vec2(0.2, 0.42), 0.22)), max(spot(p, vec2(0.42, 0.08), 0.2), spot(p, vec2(-0.42, -0.12), 0.26)));
    float pits = max(max(spot(p, vec2(0.12, -0.55), 0.13), spot(p, vec2(-0.18, -0.38), 0.07)), max(spot(p, vec2(0.5, -0.4), 0.09), spot(p, vec2(0.02, 0.06), 0.06)));
    vec3 color = mix(vec3(0.93, 0.92, 0.84), vec3(0.36, 0.39, 0.46), seas * 0.75);
    color = mix(color, vec3(1.0, 0.99, 0.93), pits * 0.6);
    // Ciemną stronę ledwo widać, i to tylko w nocy.
    color = mix(vec3(0.07, 0.09, 0.17), color, lit);
    float halo = pow(max(0.0, 1.0 - length(at)), 2.0) * 0.45 * max(0.0, glow.z * 0.5 + 0.5) * dark;
    float body = disc * mix(dark * 0.75, 1.0, lit);
    gl_FragColor = vec4(mix(vec3(0.66, 0.76, 1.0), color, disc), mix(halo, body, disc) * power);
    #include <colorspace_fragment>
  }`;
function createLamp(fragmentShader: string): Mesh<PlaneGeometry, ShaderMaterial> {
  return new Mesh(new PlaneGeometry(2, 2).scale(0.5, 0.5, 1), new ShaderMaterial({ vertexShader: FLAT, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, uniforms: { tone: { value: new Color() }, power: { value: 1 }, dark: { value: 0 }, glow: { value: new Vector3(0, 0, 1) } } }));
}

/** Niebo i chmury. Całość podąża za kamerą, więc nigdy się do nich nie dochodzi. */
export function createSky(seed: number): { object: Group; /** Kolor nieba i to, jak mocno widać gwiazdy, od 0 do 1. */
  setTint(color: Color, dark: number): void;
  /** Ustawia słońce i księżyc. `grey` od 0 do 1 mówi, jak bardzo zasłaniają je chmury albo popiół. */
  setLamps(light: Daylight, grey: number): void } {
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
  const sun = createLamp(SUN_LOOK), moon = createLamp(MOON_LOOK), ahead = new Vector3(), right = new Vector3(), up = new Vector3(), toMoon = new Vector3();
  sky.add(sun, moon);
  const place = (lamp: Mesh, { x, y, z }: Way, size: number, distance: number) => { lamp.position.set(x, y, z).multiplyScalar(distance); lamp.scale.setScalar(size); lamp.lookAt(sky.position); };
  return { object: sky, setLamps: (light, grey) => {
    const clear = 1 - grey;
    sun.visible = light.sunAt.y > -0.12 && clear > 0.05;
    if (sun.visible) {
      place(sun, light.sunAt, 560, 2150);
      sun.material.uniforms.tone!.value.copy(light.sun);
      sun.material.uniforms.power!.value = clear;
    }
    // W dzień księżyc jest blady, a blisko słońca ginie w jego blasku.
    const lit = moonLit(light.moonAge), power = clear * (0.35 + 0.65 * light.dark) * Math.min(1, lit * 14);
    moon.visible = light.moonAt.y > -0.08 && power > 0.04;
    if (moon.visible) {
      place(moon, light.moonAt, 250, 2100);
      moon.updateMatrix();
      // Jasna strona patrzy zawsze ku słońcu: przed pełnią na zachód, a po pełni na wschód.
      const { x, y, z } = light.moonAt, turn = light.moonAge * Math.PI * 2;
      right.setFromMatrixColumn(moon.matrix, 0).normalize();
      up.setFromMatrixColumn(moon.matrix, 1).normalize();
      ahead.set(light.sunAt.x, light.sunAt.y, light.sunAt.z);
      ahead.addScaledVector(toMoon.set(x, y, z), -(ahead.x * x + ahead.y * y + ahead.z * z)).normalize();
      moon.material.uniforms.glow!.value.set(ahead.dot(right) * Math.abs(Math.sin(turn)), ahead.dot(up) * Math.abs(Math.sin(turn)), -Math.cos(turn));
      moon.material.uniforms.power!.value = power;
      moon.material.uniforms.dark!.value = light.dark;
    }
  }, setTint: (tint, dark) => {
    air.color.copy(tint);
    shine.opacity = dark * 0.9;
    points.visible = dark > 0.05;
  } };
}
