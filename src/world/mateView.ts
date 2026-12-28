import { isPole, type FishingTool } from "../game/fishing";
import type { WornIds } from "../game/armour";
import { CanvasTexture, Group, Sprite, SpriteMaterial } from "three";
import { looks, type LookId } from "../game/data/looks";
import type { ItemId } from "../game/data/items";
import type { StoreKind } from "../game/data/stores";
import type { Job } from "../models/moves";
import { jobTime } from "../models/moves";
import { createCastaway, type Castaway } from "../models/objects";
import { loadBody } from "./bodies";
import type { Position } from "../game/state";
import { BERTHS } from "../game/night";

/** Drugi gracz: gdzie jest i co robi, według ostatniej wiadomości z serwera. */
export interface MateLook { /** Jedzie windą albo schodzi po drabinie na tej wysokości. */ ride?: { y: number }; /** Piętro domu. */ level?: Position["level"]; /** Płynie wpław. */ swims?: true; /** Nurkuje na tej wysokości, a z `dry` stoi w pokoju z powietrzem. */ y?: number; dry?: true; low?: true; aim?: number; blow?: { n: number; x: number; z: number }; id: number; look: LookId; x: number; z: number; hand: ItemId | null; offhand: ItemId | null; back?: ItemId; load?: ItemId; box?: StoreKind; peek?: { x: number; z: number }; worn?: WornIds; pack?: ItemId; lit: boolean; work?: { job: Job | null; x: number; z: number; roast?: ItemId; high?: boolean; fish?: { tool: FishingTool; phase: string } }; lies?: { kind: keyof typeof BERTHS | "ground"; x: number; z: number; turn: number; level?: Position["level"] }; away?: true }
export interface MateView {
  object: Group;
  set(list: readonly MateLook[]): void;
  /** `deck` mówi, gdzie na łodzi jest ta osoba, albo null, gdy nie płynie. */
  step(now: number, dt: number, height: (p: Position) => number, still: boolean, wave: (x: number, z: number) => number, deck: (id: number) => OnDeck | null): void;
}

/** Miejsce na pokładzie na mapie. `rows` to dłubanka, w której się wiosłuje. */
export interface OnDeck { x: number; y: number; z: number; turn: number; rows: boolean; moving: boolean }
const SCALE = 0.92;
/** Tyle sekund trwa zamach. */
const BLOW = 0.46;

function nameTag(text: string): Sprite {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = 384;
  canvas.height = 80;
  pen.font = "52px 'Caveat Brush', cursive";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineWidth = 10;
  pen.lineJoin = "round";
  pen.strokeStyle = "#2a170c";
  pen.fillStyle = "#fff2d2";
  pen.strokeText(text, 192, 42);
  pen.fillText(text, 192, 42);
  const tag = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false }));
  tag.scale.set(0.24, 0.05, 1);
  tag.renderOrder = 5;
  return tag;
}

export function createMateView(): MateView {
  const object = new Group(), all = new Map<number, { body: Castaway; tag: Sprite; want: MateLook; at: Position; y: number; stride: number; since: number; held: string; busy: boolean; asleep: boolean; low: boolean; blow: number; aims: boolean; rowed: number; rowing: boolean; tilt: number; wet: boolean }>();
  return {
    object,
    set(list) {
      for (const want of list) {
        const known = all.get(want.id);
        if (known) {
          if ((known.want.work?.x ?? null) !== (want.work?.x ?? null) || known.want.work?.fish?.phase !== want.work?.fish?.phase) known.since = 0;
          if (want.blow && want.blow.n !== known.want.blow?.n) known.blow = 0;
          known.want = want;
          continue;
        }
        const body = createCastaway(), tag = nameTag(looks[want.look].name);
        body.group.scale.setScalar(SCALE);
        object.add(tag);
        all.set(want.id, { body, tag, want, at: { x: want.x, z: want.z }, y: NaN, stride: 0, since: 0, held: "", busy: false, asleep: false, low: false, blow: Infinity, aims: false, rowed: 0, rowing: false, tilt: 0, wet: false });
        void loadBody(want.look).then((model) => body.embody(model, SCALE, want.look), (error: unknown) => console.warn("Nie udało się wczytać postaci", error))
          .then(() => { if (all.get(want.id)?.body === body) object.add(body.group); });
      }
      for (const [id, one] of all) if (!list.some((want) => want.id === id)) { object.remove(one.body.group, one.tag); all.delete(id); }
    },
    step(now, dt, height, still, wave, deck) {
      for (const one of all.values()) {
        const ride = one.want.away ? null : deck(one.want.id);
        if (one.rowing && !ride?.rows) { one.rowing = false; one.body.relax(); }
        if (ride) {
          const { body, want } = one, { group } = body, held = `${want.hand} ${want.offhand} ${want.lit} ${want.back} ${want.pack} ${JSON.stringify(want.worn)}`;
          if (held !== one.held) { one.held = held; body.hold(want.hand, want.offhand, want.lit); body.sling(want.back ?? null); body.dress(want.worn ?? {}); body.carry(want.pack ?? null); }
          if (one.wet) body.dryOff();
          if (one.busy || one.aims) body.relax();
          Object.assign(one, { at: { x: ride.x, z: ride.z }, y: ride.y, wet: false, asleep: false, busy: false, aims: false, tilt: 0 });
          group.position.set(ride.x, ride.y, ride.z);
          group.rotation.set(0, ride.turn, 0);
          if (ride.rows) { if (ride.moving) one.rowed += dt; one.rowing = true; body.paddle(one.rowed, ride.moving); } else body.pose(null);
          body.settle(dt, still);
          one.tag.position.set(ride.x, ride.y + (ride.rows ? 1.75 : 2.25), ride.z);
          continue;
        }
        const { body, want } = one, { group } = body, { lies } = want, spot = lies ?? want, dx = spot.x - one.at.x, dz = spot.z - one.at.z, gap = Math.hypot(dx, dz);
        // Wiadomości przychodzą kilka razy na sekundę, więc postać płynnie dogania ostatnie znane miejsce.
        const share = gap > 12 ? 1 : Math.min(1, dt * 8), moved = gap > 12 ? 0 : gap * share;
        one.at = { x: one.at.x + dx * share, z: one.at.z + dz * share, ...(spot.level && { level: spot.level }) };
        const diving = want.y !== undefined && !want.away, floats = diving && want.dry !== true, swims = (want.swims === true && !diving || floats) && !want.away, before = one.y, ground = want.ride ? want.ride.y : diving ? want.y! - (floats ? 0 : 0.95) : swims ? wave(one.at.x, one.at.z) - 0.12 : height(one.at);
        one.y = Number.isNaN(one.y) || Math.abs(ground - one.y) > 3 ? ground : one.y + (ground - one.y) * Math.min(1, dt * (diving ? 8 : 12));
        const held = `${want.hand} ${want.offhand} ${want.lit} ${want.back} ${want.pack} ${JSON.stringify(want.worn)}`;
        if (held !== one.held) { one.held = held; body.hold(want.hand, want.offhand, want.lit); body.sling(want.back ?? null); body.dress(want.worn ?? {}); body.carry(want.pack ?? null); }
        body.lug(want.load ?? null, want.box ?? null);
        const berth = lies && lies.kind !== "ground" ? BERTHS[lies.kind] : null, facing = berth && lies ? (berth.along ? lies.turn - Math.PI / 2 : lies.turn) : lies ? null : want.peek && gap < 0.05 ? Math.atan2(want.peek.x - one.at.x, want.peek.z - one.at.z) : want.work ? Math.atan2(want.work.x - one.at.x, want.work.z - one.at.z) : gap > 0.05 ? Math.atan2(dx, dz) : null;
        if (facing !== null) { const turn = facing - group.rotation.y; group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 10); }
        const asleep = want.away === true || lies !== undefined;
        if (one.asleep !== asleep) { one.asleep = asleep; group.rotation.order = "YXZ"; group.rotation.z = asleep ? Math.PI / 2 : 0; if (!asleep) body.dryOff(); }
        if (one.busy && !want.work) body.relax();
        one.busy = want.work !== undefined;
        one.since += dt;
        group.position.set(one.at.x, one.y, one.at.z);
        if (one.wet && !swims) { one.tilt = group.rotation.x = 0; body.dryOff(); }
        one.wet = swims;
        if (floats) {
          const lift = Number.isNaN(before) ? 0 : one.y - before, lying = moved > 0.002 ? Math.PI / 2 - Math.max(-0.9, Math.min(0.9, Math.atan2(lift, moved))) : lift < -0.002 ? 2.7 : 0.35, turned = group.rotation.y;
          one.tilt += (lying - one.tilt) * Math.min(1, dt * 4);
          group.rotation.order = "YXZ";
          group.rotation.x = one.tilt;
          group.position.set(one.at.x - Math.sin(turned) * Math.sin(one.tilt) * 0.95, one.y - Math.cos(one.tilt) * 0.95, one.at.z - Math.cos(turned) * Math.sin(one.tilt) * 0.95);
          body.swim((one.stride += Math.max(dt * 1.6, Math.hypot(moved, lift) * 2.2)), moved > 0.002 || Math.abs(lift) > 0.002, { fins: want.worn?.feet === "fins" }, true);
        } else if (swims) {
          // Tak samo jak własna postać: w ruchu leży na wodzie, a w miejscu wystaje z niej głowa.
          one.tilt += ((moved > 0.004 ? 1.3 : 0.25) - one.tilt) * Math.min(1, dt * 4);
          const turned = group.rotation.y, lean = Math.sin(one.tilt) * 0.95;
          group.rotation.order = "YXZ";
          group.rotation.x = one.tilt;
          group.position.set(one.at.x - Math.sin(turned) * lean, one.y - 1.38 * Math.cos(one.tilt) + 0.17 * Math.sin(one.tilt), one.at.z - Math.cos(turned) * lean);
          body.swim((one.stride += Math.max(dt * 1.6, moved * 2.6)), moved > 0.004, { fins: want.worn?.feet === "fins" }, false);
        } else if (asleep) {
          group.position.x += Math.cos(group.rotation.y) * 0.95;
          group.position.z -= Math.sin(group.rotation.y) * 0.95;
          group.position.y += 0.24 + (berth?.high ?? 0);
          body.lie(still ? 0 : now);
        } else if (want.work) {
          body.pose(null);
          const fish = want.work.fish;
          if (fish && !isPole(fish.tool)) body.fish(fish.tool as "fishingRod" | "castNet", fish.phase, one.since, Math.min(1, one.since / 1.2), 0.6, 0);
          else if (want.work.roast) body.roast(want.work.roast, Math.max(0.5, Math.min(1.7, Math.hypot(want.work.x - one.at.x, want.work.z - one.at.z) - 0.5)), want.work.high === true, one.since);
          else if (want.work.job) body.swing((one.since / jobTime(want.work.job)) % 1, want.work.job); else body.tinker(one.since);
        } else if (moved > 0.004) body.pose((one.stride += moved * 2.6));
        else body.pose(null);
        if (one.low !== (want.low === true)) { one.low = want.low === true; body.crouch(one.low); }
        const weapon = want.hand ?? (want.offhand === "torch" ? "torch" : null), aims = want.aim !== undefined && weapon !== null && !asleep && !want.work;
        if (aims) { group.rotation.y = want.aim!; body.aim(weapon!, 1, 0, 1); }
        else if (one.aims) body.pose(null);
        one.aims = aims;
        if (one.blow < BLOW && want.blow) {
          one.blow += dt;
          group.rotation.y = Math.atan2(want.blow.x - one.at.x, want.blow.z - one.at.z);
          body.strike(Math.min(1, one.blow / BLOW));
        }
        body.settle(dt, still);
        one.tag.position.set(one.at.x, one.y + (swims || floats ? 0.9 : asleep ? 1.1 : 2.25), one.at.z);
      }
    },
  };
}
