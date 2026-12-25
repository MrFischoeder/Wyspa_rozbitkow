#!/bin/sh
# Skleja ujęcia w jeden film z przenikaniem. sh tools/film/join.sh <folder z ujęciami> <plik wynikowy>
set -e
from=$(realpath "$1") to=$(realpath -m "$2")
cd "$(dirname "$0")"
node -e '
const { shots } = require("./shots.cjs"), [dir, out] = process.argv.slice(1), FADE = 0.4;
const inputs = shots.flatMap(({ name }) => ["-i", `${dir}/${name}.mp4`]);
let at = 0, last = "0:v", graph = [];
shots.slice(1).forEach((shot, i) => { at += shots[i].seconds - FADE; graph.push(`[${last}][${i + 1}:v]xfade=transition=fade:duration=${FADE}:offset=${at.toFixed(2)}[v${i}]`); last = `v${i}`; });
const end = at + shots.at(-1).seconds;
graph.push(`[${last}]fade=t=in:d=0.6,fade=t=out:st=${(end - 0.8).toFixed(2)}:d=0.8,format=yuv420p[out]`);
require("node:child_process").execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", graph.join(";"), "-map", "[out]", "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-movflags", "+faststart", out], { stdio: "inherit" });
' "$from" "$to"
