// Ujęcia intra. `query` to adres sceny (jak w CLAUDE.md), `aim` raz na początku szuka tematu ujęcia, a `cam` daje kamerę dla `t` od 0 do 1.
// Obie funkcje działają w przeglądarce i znają `film`: set, isles, find, height, player, animals, voyage.
const orbit = `const orbit = (at, from, to, far, high, look, t) => { const a = (from + (to - from) * t) * Math.PI / 180, d = Array.isArray(far) ? far[0] + (far[1] - far[0]) * t : far, h = Array.isArray(high) ? high[0] + (high[1] - high[0]) * t : high, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; return { eye: { x, y: Math.max(film.height(x, z) + 0.8, at.y + h), z }, to: { x: at.x, y: at.y + look, z: at.z } }; };`;
module.exports = { orbit, shots: [
  { name: "sztorm", seconds: 4.5, query: "morze=home&pogoda=storm&godzina=17.5", keys: ["KeyW"],
    aim: () => ({}), cam: (t) => { const p = film.player(), at = { x: p.x, y: 0, z: p.z }; return orbit(at, 150, 190, 13, [2.2, 3.4], 1.6, t); } },
  { name: "wrak", seconds: 4.5, query: "heks=0&x=-180&z=0&godzina=6.7&spokoj",
    aim: () => { const { wreck } = film.isles.fields[0]; return { x: wreck.x, y: film.height(wreck.x, wreck.z), z: wreck.z }; }, cam: (t, at) => orbit(at, 95, 60, [26, 19], [2.5, 5.5], 3, t) },
  { name: "wulkan", seconds: 4.5, query: "heks=17&x=120&z=200&godzina=18.4&wulkan=drzenie&spokoj",
    aim: () => { const { lava } = film.isles.fields[17]; return { x: lava.x, y: 0, z: lava.z }; }, cam: (t, at) => orbit(at, 25, 45, [230, 200], [26, 36], 36, t) },
  { name: "swiatynia", seconds: 5, query: "heks=10&x=190&z=190&godzina=8&spokoj",
    aim: () => { const o = film.isles.ruins[0]; return { x: o.x, y: o.y, z: o.z }; }, cam: (t, at) => orbit(at, 20, 52, [92, 66], [34, 25], 6, t) },
  { name: "osada", seconds: 5, query: "osada&x=0&z=12&godzina=18.2",
    aim: () => { const o = film.isles.stations[1]; return { x: o.x, y: o.y, z: o.z }; }, cam: (t, at) => orbit(at, 192, 232, [17, 14], [3, 5], 1.6, t) },
  { name: "poscig", seconds: 4.5, wait: 0.5, query: "heks=3&x=40&z=-20&kat=250&godzina=17.7&spokoj&stwor=cannibal,cannibalBrute,cannibal&dalej=3.2&obok=180&postac=bearded", keys: ["ShiftLeft", "KeyW"],
    aim: () => film.animals().length >= 3 && {}, cam: (t) => { const p = film.player(), a = 62 + 14 * t; return { ...orbit({ x: p.x, y: film.height(p.x, p.z), z: p.z }, a, a, 15, 2.6, 1.3, 0), cast: true, fov: 20 }; } },
  { name: "gleboko", seconds: 5, query: "nurkuj=0&y=-5",
    aim: () => ({ x: 0, y: -6, z: -10 }), cam: (t, at) => { const a = (30 + 55 * t) * Math.PI / 180; return { eye: { x: at.x + Math.sin(a) * 24, y: -2.6 - t, z: at.z + Math.cos(a) * 24 }, to: { x: at.x, y: -6, z: at.z }, fov: 60 }; } },
  { name: "erupcja", seconds: 6, query: "heks=17&x=120&z=200&godzina=20.3&wulkan=erupcja&spokoj", wait: 6,
    aim: () => { const { lava } = film.isles.fields[17]; return { x: lava.x, y: 0, z: lava.z }; }, cam: (t, at) => orbit(at, 60, 45, [190, 215], [20, 30], 46, t) },
] };
