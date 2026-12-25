// Nagrywa intro z gry, klatka po klatce, więc film jest płynny także na wolnym komputerze.
// Potrzebuje serwera deweloperskiego i ffmpeg. node tools/film/record.cjs <port> <folder> <szer>x<wys> [ujęcie…] [--proba]
// Z `--proba` robi tylko trzy zdjęcia z każdego ujęcia.
const { chromium } = require("playwright"), { spawn } = require("node:child_process"), fs = require("node:fs"), { orbit, shots } = require("./shots.cjs");
const [port, out, size, ...rest] = process.argv.slice(2), trial = rest.includes("--proba"), wanted = rest.filter((one) => !one.startsWith("--")), [width, height] = size.split("x").map(Number), FPS = 24;
/** Zegar gry, który po przełączeniu rusza się tylko o jedną klatkę naraz. */
const clock = () => {
  const now = performance.now.bind(performance), real = window.requestAnimationFrame.bind(window), queue = [];
  let time = null;
  performance.now = () => time ?? now();
  window.requestAnimationFrame = (run) => (time === null ? real((at) => (time === null ? run(at) : queue.push(run))) : queue.push(run));
  window.freeze = () => { time = now(); };
  window.step = (ms) => { time += ms; for (const run of queue.splice(0)) run(time); };
};
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const record = async (shot) => {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (error) => console.log(shot.name, error.message));
    await page.addInitScript(clock);
    await page.goto(`http://localhost:${port}/Wyspa_rozbitkow/?film&seed=7&${shot.query}`);
    await page.waitForFunction(() => window.film && document.body.dataset.ready === "true", null, { timeout: 90_000 });
    // Świat dogrywa się w tle, więc czekamy, aż pojawi się temat ujęcia.
    await page.waitForFunction(`(window.shotAt = (${shot.aim})())`, null, { timeout: 60_000, polling: 500 });
    await page.waitForTimeout(shot.soon ? 200 : 3000);
    for (const key of shot.keys ?? []) await page.keyboard.down(key);
    await page.evaluate(`${orbit}; window.shotOf = (${shot.cam}); freeze();
      window.frame = (t, ms) => { film.set(shotOf(t, shotAt)); step(ms); return document.getElementById("scene").toDataURL("image/jpeg", 0.95); };`);
    // Rozgrzewka: świat dogrywa okolicę kamery, a stworzenia ruszają.
    for (let i = 0; i < (shot.wait ?? 2) * 8; i++) await page.evaluate(() => { frame(0, 125); });
    const count = Math.round(shot.seconds * FPS), bytes = async (t, ms) => Buffer.from((await page.evaluate(([a, b]) => frame(a, b), [t, ms])).split(",")[1], "base64");
    if (trial) {
      for (const [i, t] of [0, 0.5, 1].entries()) { for (let j = 0; j < 12; j++) await bytes(t, (shot.seconds * 1000) / 24); fs.writeFileSync(`${out}/${shot.name}-${i}.jpg`, await bytes(t, 1)); }
    } else {
      const film = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", "-pix_fmt", "yuv420p", `${out}/${shot.name}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
      for (let i = 0; i < count; i++) if (!film.stdin.write(await bytes(i / (count - 1), 1000 / FPS))) await new Promise((done) => film.stdin.once("drain", done));
      film.stdin.end();
      await new Promise((done) => film.once("close", done));
    }
    console.log("gotowe", shot.name);
    await page.close();
  };
  const list = shots.filter(({ name }) => !wanted.length || wanted.includes(name));
  for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map((shot) => record(shot).catch((error) => console.log("błąd", shot.name, error.message.slice(0, 300)))));
  await browser.close();
})();
