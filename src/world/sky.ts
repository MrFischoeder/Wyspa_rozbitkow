import { PlaneGeometry, ShaderMaterial, Vector3, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, LineSegments, Points, SphereGeometry } from "three";
import { createRng } from "../game/rng";
import { merge, part, roughen } from "../models/mesh";
import { moonLit } from "../game/moon";
import type { Daylight, Way } from "./daylight";
import { constellationIds, constellations, loneStars, type Star } from "../game/data/stars";
import { fromGalaxy, pole, starWay } from "./heavens";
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

const TINTS: Record<Star["tint"], number> = { b: 0xbcd2ff, w: 0xffffff, y: 0xffe9b8, r: 0xffa878 };
/** Przy samym horyzoncie gwiazdy gasną w mgle, a niżej ich nie ma. */
const STAR_PLACE = `attribute float size; attribute vec3 tint; uniform float sharp; varying vec3 color; varying float seen;
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0);
    seen = smoothstep(0.0, 0.07, normalize(at.xyz - cameraPosition).y);
    color = tint; gl_PointSize = size * sharp; gl_Position = projectionMatrix * viewMatrix * at;
  }`;
const STAR_LOOK = `uniform float power; varying vec3 color; varying float seen;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0, core = smoothstep(0.5, 0.3, r), halo = pow(max(0.0, 1.0 - r), 2.0) * 0.5;
    gl_FragColor = vec4(mix(color, vec3(1.0), core * 0.6), max(core, halo) * power * seen);
    #include <colorspace_fragment>
  }`;
const LINE_PLACE = `uniform vec3 way; varying float seen;
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0); vec3 to = normalize(at.xyz - cameraPosition);
    seen = smoothstep(0.02, 0.09, to.y) * smoothstep(0.8, 0.95, dot(to, way)); gl_Position = projectionMatrix * viewMatrix * at;
  }`;
const LINE_LOOK = `uniform float power; varying float seen; void main() { gl_FragColor = vec4(0.72, 0.84, 1.0, seen * power * 0.55);
    #include <colorspace_fragment>
  }`;
const FAR = 2200, AXIS = new Vector3(pole.x, pole.y, pole.z);

/** Prawdziwe gwiazdozbiory i drobny pył gwiazd między nimi. Wszystko krąży razem wokół Gwiazdy Polarnej. */
function createStars(rng: () => number) {
  const object = new Group(), spots: number[] = [], sizes: number[] = [], tints: number[] = [], color = new Color(), lines: number[] = [];
  const put = (star: Pick<Star, "ra" | "dec">, size: number, tint: number) => { const { x, y, z } = starWay(star, 0); spots.push(x * FAR, y * FAR, z * FAR); sizes.push(size); color.setHex(tint).toArray(tints, tints.length); };
  for (const star of [...constellationIds.flatMap((id) => constellations[id].stars as readonly Star[]), ...loneStars]) put(star, star.name === "Gwiazda Polarna" ? 12 : Math.max(4.6, 12.5 - star.mag * 2.2), TINTS[star.tint]);
  for (let i = 0; i < 420; i++) { const shade = 0.35 + rng() * 0.3; put({ ra: rng() * 24, dec: (Math.asin(rng() * 2 - 1) * 180) / Math.PI }, 1.6 + rng() * 1.2, color.setRGB(shade, shade, shade * 1.15).getHex()); }
  // Droga Mleczna: im bliżej środka pasa, tym gęściej, a najgęściej w Strzelcu.
  for (let i = 0; i < 900; i++) {
    const { ra, dec } = fromGalaxy(((rng() + rng() - 1) * 0.5 + (rng() < 0.45 ? rng() : 0)) * Math.PI * 2, (rng() + rng() + rng() - 1.5) * 0.24), shade = 0.2 + rng() * 0.28;
    put({ ra, dec }, 1.8 + rng() * 2.4, color.setRGB(shade, shade, shade * 1.2).getHex());
  }
  for (const id of constellationIds) {
    const { stars, lines: pairs } = constellations[id];
    for (const [a, b] of pairs) for (const one of [a, b]) { const { x, y, z } = starWay(stars[one]!, 0); lines.push(x * FAR, y * FAR, z * FAR); }
  }
  const uniforms = { power: { value: 0 }, sharp: { value: Math.min(2, globalThis.devicePixelRatio || 1) } }, trace = { power: { value: 0 }, way: { value: new Vector3(0, 1, 0) } };
  const dots = new BufferGeometry(), drawn = new BufferGeometry();
  dots.setAttribute("position", new BufferAttribute(new Float32Array(spots), 3)).setAttribute("size", new BufferAttribute(new Float32Array(sizes), 1)).setAttribute("tint", new BufferAttribute(new Float32Array(tints), 3));
  drawn.setAttribute("position", new BufferAttribute(new Float32Array(lines), 3));
  const points = new Points(dots, new ShaderMaterial({ vertexShader: STAR_PLACE, fragmentShader: STAR_LOOK, transparent: true, depthWrite: false, uniforms }));
  const strokes = new LineSegments(drawn, new ShaderMaterial({ vertexShader: LINE_PLACE, fragmentShader: LINE_LOOK, transparent: true, depthWrite: false, uniforms: trace }));
  // Przed tarczą księżyca, żeby gwiazdy nie prześwitywały przez jego ciemną stronę.
  points.renderOrder = strokes.renderOrder = -1;
  points.frustumCulled = strokes.frustumCulled = false;
  strokes.visible = false;
  object.add(points, strokes);
  let shining = 0;
  return {
    object,
    turn(angle: number, power: number) { object.quaternion.setFromAxisAngle(AXIS, -angle); shining = power; uniforms.power.value = power; object.visible = power > 0.05; },
    gaze(way: Way | null, dt: number) {
      if (way) trace.way.value.set(way.x, way.y, way.z);
      trace.power.value += ((way ? shining : 0) - trace.power.value) * Math.min(1, dt * 3);
      strokes.visible = trace.power.value > 0.02;
    },
  };
}

/** Niebo i chmury. Całość podąża za kamerą, więc nigdy się do nich nie dochodzi. */
export function createSky(seed: number): { object: Group; setTint(color: Color): void;
  /** Ustawia słońce i księżyc. `grey` od 0 do 1 mówi, jak bardzo zasłaniają je chmury albo popiół. */
  setLamps(light: Daylight, grey: number): void;
  /** Kreski gwiazdozbiorów pokazują się tam, gdzie patrzy kamera uniesiona w górę. */
  setGaze(way: Way | null, dt: number): void } {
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
  const stars = createStars(rng);
  sky.add(stars.object);
  const sun = createLamp(SUN_LOOK), moon = createLamp(MOON_LOOK), ahead = new Vector3(), right = new Vector3(), up = new Vector3(), toMoon = new Vector3();
  sky.add(sun, moon);
  const place = (lamp: Mesh, { x, y, z }: Way, size: number, distance: number) => { lamp.position.set(x, y, z).multiplyScalar(distance); lamp.scale.setScalar(size); lamp.lookAt(sky.position); };
  return { object: sky, setGaze: stars.gaze, setLamps: (light, grey) => {
    const clear = 1 - grey;
    stars.turn(light.turn, light.dark * clear);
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
  }, setTint: (tint) => {
    air.color.copy(tint);
  } };
}
