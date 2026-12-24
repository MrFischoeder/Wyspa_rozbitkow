// Upraszcza siatkę ze standardowego wejścia: node simplify.mjs <katalog meshoptimizer> <trójkąty> <pilnuj krawędzi: 0|1>
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const [, , lib, count, lock] = process.argv, { MeshoptSimplifier } = await import(pathToFileURL(`${lib}/index.js`).href);
await MeshoptSimplifier.ready;
const { positions, indices } = JSON.parse(readFileSync(0, "utf8"));
const [out, error] = MeshoptSimplifier.simplify(new Uint32Array(indices), new Float32Array(positions), 3, Number(count) * 3, 1, lock === "1" ? ["LockBorder"] : []);
process.stdout.write(JSON.stringify({ indices: [...out], error }));
