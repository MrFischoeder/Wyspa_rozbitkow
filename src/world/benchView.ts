import { type BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, MeshLambertMaterial, Object3D } from "three";
import { createBillet, createBlock, createHalf, createTrestle } from "../models/tools";

/** Stanowisko do drewna: miejsce, kierunek pracującej osoby i chwila zamachu od 0 do 1. */
export interface Bench { x: number; y: number; z: number; turn: number; job: "split" | "saw"; phase: number; away?: number }
/** Tyle stanowisk widać naraz. */
const MOST = 8;
/** Pieniek i kozioł stoją tyle metrów przed człowiekiem. */
const BENCH_AWAY = { split: 0.86, saw: 0.52 } as const;

/** Pieńki z kłodami, które pękają na pół, i kozły do piłowania: dla gracza i dla pracowników. */
export function createBenchView() {
  const object = new Group(), skin = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), spot = new Object3D();
  const meshes: Partial<Record<"block" | "billet" | "half" | "trestle", InstancedMesh>> = {}, makers = { block: createBlock, billet: createBillet, half: createHalf, trestle: createTrestle } satisfies Record<string, () => BufferGeometry>;
  const put = (id: keyof typeof makers) => {
    let mesh = meshes[id];
    if (!mesh) {
      mesh = meshes[id] = new InstancedMesh(makers[id](), skin, MOST * 2);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      object.add(mesh);
    }
    spot.updateMatrix();
    if (mesh.count < MOST * 2) mesh.setMatrixAt(mesh.count++, spot.matrix);
  };
  return {
    object,
    update(benches: readonly Bench[]) {
      for (const mesh of Object.values(meshes)) mesh.count = 0;
      for (const { x, y, z, turn, job, phase, away = BENCH_AWAY[job] } of benches) {
        const at = { x: x + Math.sin(turn) * away, z: z + Math.cos(turn) * away };
        spot.rotation.set(0, turn, 0, "YXZ");
        spot.scale.setScalar(1);
        spot.position.set(at.x, y, at.z);
        if (job === "saw") { put("trestle"); continue; }
        put("block");
        // Po uderzeniu połówki odskakują na boki, a przed następnym zamachem na pieńku stoi nowa kłoda.
        if (phase > 0.42) { spot.position.y += 0.46; put("billet"); continue; }
        const t = phase / 0.42, out = 0.05 + t * 0.62, up = 0.46 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.16 - Math.max(0, t - 0.35) * 0.7;
        for (const side of [-1, 1]) {
          spot.position.set(at.x + Math.cos(turn) * side * out, y + Math.max(0.02, up), at.z - Math.sin(turn) * side * out);
          spot.rotation.set(0, turn + (side > 0 ? 0 : Math.PI), -t * 1.5, "YXZ");
          put("half");
        }
      }
      for (const mesh of Object.values(meshes)) { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; }
    },
  };
}
