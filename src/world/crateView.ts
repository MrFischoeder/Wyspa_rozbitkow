import { DoubleSide, FrontSide, Group, Mesh, MeshLambertMaterial } from "three";
import { CRATE, CRATE_IDS } from "../game/crates";
import { createTideLine, createCrateDoor, createCrateFrame, createCrateLining, createCratePlate } from "../models/crates";
import { merge } from "../models/mesh";
import { crateParts, fromCrate, inCrate, SEA_CRATE, toCrate } from "./crates";
import { idInZone, zoneOf, type FieldItem } from "./fieldItems";
import type { Point } from "./hex";

const SEEN = 330;
/** Kontenery ze sztormu. Każdy to jedna siatka z zewnątrz, a gdy gracz jest w środku, zamiast niej samo wnętrze. */
export function createCrateView(groundAt: (x: number, z: number) => number) {
  const object = new Group(), outer = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }), inner = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: FrontSide });
  let crates: { body: FieldItem; key: string; shell: Mesh; lining: Mesh; line: Mesh }[] = [];
  const free = (one: (typeof crates)[number]) => { object.remove(one.shell, one.lining, one.line); one.shell.geometry.dispose(); one.line.geometry.dispose(); one.lining.geometry.dispose(); };
  return {
    object,
    set(items: readonly FieldItem[]) {
      const next = items.filter(({ kind }) => kind === "seaCrate").map((body) => {
        const left = new Set(items.filter((one) => (one.kind === "cratePlate" || one.kind === "crateDoor") && zoneOf(one.id) === zoneOf(body.id)).map(({ id }) => idInZone(id))), key = `${body.id}|${body.x}|${[...left].join()}`;
        const same = crates.find((one) => one.key === key);
        if (same) return same;
        const shell = new Mesh(merge([createCrateFrame(), ...crateParts.filter(({ id }) => left.has(id)).map(({ kind, x, z, turn }) => (kind === "crateDoor" ? createCrateDoor() : createCratePlate()).rotateY(turn).translate(x, 0, z))]), outer);
        const lining = new Mesh(createCrateLining((index) => !left.has(CRATE_IDS.parts + index)), inner);
        for (const mesh of [shell, lining]) { mesh.position.set(body.x, body.y, body.z); mesh.rotation.y = body.turn; mesh.castShadow = mesh === shell; mesh.receiveShadow = true; object.add(mesh); }
        // Linia na piasku pokazuje strefę, z której fale zabiorą wszystko.
        const line = new Mesh(createTideLine(CRATE.zone.long, CRATE.zone.wide, (x, z) => { const p = fromCrate(body, { x, z }); return groundAt(p.x, p.z) - body.y; }), inner);
        line.position.set(body.x, body.y, body.z);
        line.rotation.y = body.turn;
        object.add(line);
        lining.visible = false;
        return { body, key, shell, lining, line };
      });
      for (const one of crates) if (!next.includes(one)) free(one);
      crates = next;
    },
    /** Gdy sama kamera znajdzie się w kontenerze, a gracz stoi obok, kontener na chwilę znika. */
    update(player: Point, eye: Point & { y: number }) {
      for (const { body, shell, lining, line } of crates) {
        const within = inCrate(toCrate(body, player));
        lining.visible = within;
        line.visible = Math.hypot(body.x - player.x, body.z - player.z) < 45;
        shell.visible = !within && !(eye.y < body.y + SEA_CRATE.high + 0.2 && inCrate(toCrate(body, eye), 0.15)) && Math.hypot(body.x - player.x, body.z - player.z) < SEEN;
      }
    },
  };
}
