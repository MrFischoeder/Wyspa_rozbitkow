"""Pięć dźwięków takich jak pobrane z Suno, ale zrobionych od zera, do porównania. Uruchom: python3 tools/sounds/runda4.py <folder>. Wymaga numpy i ffmpeg."""
import subprocess, sys, wave
from pathlib import Path
import numpy as np

lab = (Path(__file__).parent / "make.py").read_text()
exec(lab[:lab.rindex("\nmain()")])


def mouth(x, shapes, floor=.02):
    """Gardło i usta: pasma (formanty), które zmieniają się w czasie. `shapes` to (czas 0-1, [(środek, szerokość, siła), ...])."""
    size, hop = 1024, 256
    f, window = np.fft.rfftfreq(size, 1 / SR), np.hanning(size + 1)[:-1]
    padded, out = np.pad(x, (size, size)), np.zeros(len(x) + 2 * size)
    times, table = [t for t, _ in shapes], np.array([bands for _, bands in shapes], float)
    for i in range(0, len(padded) - size, hop):
        u = np.clip((i - size / 2) / len(x), 0, 1)
        gain = np.full(len(f), floor)
        for k in range(table.shape[1]):
            c, w, a = (np.interp(u, times, table[:, k, j]) for j in range(3))
            gain = gain + a / (1 + ((f - c) / (w / 2)) ** 2)
        out[i:i + size] += np.fft.irfft(np.fft.rfft(padded[i:i + size] * window) * gain) * window
    return out[size:-size] / 1.5


def cords(l, pitch, jitter=.02, rough=0.0, tense=.12):
    """Struny głosowe: krótki impuls na każdy okres, nierówny w czasie i sile. `rough` osłabia co drugi, co daje chrypę."""
    out, at, k = np.zeros(len(pitch)), 0.0, 0
    while at < len(pitch) - 1:
        period = SR / pitch[int(at)] * (1 + jitter * l.r.standard_normal())
        n = max(4, int(period * tense * 2))
        pulse = np.diff(np.sin(np.linspace(0, np.pi, n + 1)) ** 2 * np.linspace(.3, 1, n + 1))
        i = int(at)
        pulse = pulse[:len(out) - i] / np.abs(pulse).max()
        out[i:i + len(pulse)] += pulse * (1 - rough * (k % 2) * l.r.uniform(.5, 1)) * l.r.uniform(1 - jitter * 4, 1)
        at, k = at + max(20, period), k + 1
    return out


def hammer(l):
    # Głuche drewno: kilka niskich, szybko gasnących tonów i krótki stuk.
    out = np.zeros(l.n(.5))
    put(out, l.modes(.45, [236, 512, 843, 1390, 2240], [.034, .026, .017, .010, .006], [1, .9, .65, .4, .22]) * .7, .004)
    put(out, l.noise(.1, 700, 6500) * l.env(.1, .0004, .0045) * 1.8 + l.noise(.1, 70, 260) * l.env(.1, .0015, .022) * 1.7, .004)
    return l.room(out, .22, .1, 200, 3000)


def pickup(l):
    # Dłoń po skórze, rzecz wpada na dno torby i klapa opada.
    secs = 1.05
    def brush(long, lo, hi, points):
        return l.noise(long, lo, hi, -.6) * l.curve(long, points) * l.drift(long, .018, .25, 1) + grains(l, long, int(260 * long), lo * 1.5, hi * 1.4, points, .009) * .55
    out = np.zeros(l.n(secs))
    put(out, brush(.3, 500, 4200, [(0, 0), (.35, 1), (.7, .45), (1, 0)]), 0, .9)
    put(out, brush(.24, 350, 2800, [(0, 0), (.25, 1), (1, 0)]), .27, 1)
    put(out, l.noise(.2, 80, 420, -.5) * l.env(.2, .003, .03) + l.modes(.2, [190, 410, 760], [.02, .013, .008], [1, .6, .3]) * .25, .43, 2.6)
    put(out, l.noise(.3, 60, 300, -.5) * l.env(.3, .006, .04), .06, 1.5)
    put(out, l.noise(.3, 60, 300, -.5) * l.env(.3, .006, .05), .74, 1.3)
    put(out, brush(.36, 400, 3200, [(0, 0), (.2, .8), (.5, .35), (.65, .6), (1, 0)]), .55, .7)
    return out


def eat(l):
    # Chrupnięcie to dziesiątki drobnych pęknięć naraz. Potem żucie: coraz bardziej mokre i cichsze.
    out = np.zeros(l.n(1.9))
    def crack(long, count, lo, hi):
        c = [(0, .4), (.12, 1), (.45, .5), (1, 0)]
        x = grains(l, long, count, lo, hi, c, .007) * 1.5 + grains(l, long, count // 3, lo * .4, lo * 1.6, c, .016) * 1.2
        return x + l.noise(long, 120, 480) * l.env(long, .004, long / 5) * .5
    def wet(long):
        x = mouth(l.noise(long, 250, 5000, -.8) * l.curve(long, [(0, 0), (.25, 1), (.6, .35), (1, 0)]), [(0, [(420, 260, 1), (1100, 300, .7), (2500, 600, .3)]), (1, [(650, 300, 1), (1700, 400, .8), (3000, 700, .3)])])
        for _ in range(9):
            f, d = l.r.uniform(600, 1700), l.r.uniform(.01, .024)
            put(x, l.sweep(l.curve(d, [(0, f), (1, f * l.r.uniform(1.3, 2))]), np.sin(np.linspace(0, np.pi, l.n(d)))), l.r.random() * long * .8, l.r.uniform(.04, .14))
        return x
    put(out, crack(.2, 120, 1300, 6500), .005, 1.5)
    put(out, crack(.13, 50, 1100, 5000), .14, .9)
    for at, g in [(.52, .75), (.86, .6), (1.18, .5), (1.5, .38)]:
        put(out, crack(.15, 38, 900, 3800), at, g)
        put(out, wet(.27), at + .06, g * 1.3)
    return out


def jaguar(l):
    # Niski warkot, który otwiera się w ryk i gaśnie. Chrypa to co drugi słabszy impuls i oddech w rytmie strun.
    secs = 1.9
    pitch = l.curve(secs, [(0, 46), (.22, 62), (.42, 128), (.62, 112), (1, 48)]) * (1 + .05 * l.drift(secs, .03, -1, 1))
    voice = cords(l, pitch, .06, .55, .16) + cords(l, pitch * .5, .08, .3, .1) * .5
    beat = np.convolve(np.abs(voice), np.hanning(260) / 130, "same")
    breath = l.noise(secs, 200, 5000, -.7)
    x = voice + breath * (.25 + beat / (beat.max() + 1e-9) * 1.5) * .6
    x = mouth(x, [(0, [(170, 130, 1), (480, 200, .4), (1300, 600, .14)]), (.3, [(260, 190, 1), (690, 280, .6), (1800, 900, .32)]), (.5, [(430, 260, 1), (980, 400, .8), (2300, 1300, .5)]), (.75, [(330, 220, 1), (780, 330, .5), (1900, 1000, .3)]), (1, [(180, 140, 1), (500, 230, .3), (1300, 600, .1)])], .02)
    x = x / np.abs(x).max() * l.curve(secs, [(0, 0), (.08, .5), (.25, .6), (.42, 1), (.65, .85), (1, 0)])
    return l.room(np.tanh(x * 3.2), .7, .16, 90, 2500)[:l.n(2.3)]


def warcry(l):
    # Osiem gardeł. Każde ma własną wysokość, usta i chwilę wejścia, a wszystkie krzyczą „aaa”.
    secs = 2.5
    out = np.zeros(l.n(secs + .3))
    for k in range(8):
        long, base, size = l.r.uniform(1.7, 2.3), l.r.uniform(165, 265), l.r.uniform(.9, 1.14)
        pitch = base * l.curve(long, [(0, .72), (.14, 1.18), (.5, 1.3), (.8, 1.12), (1, .7)]) * (1 + .035 * l.drift(long, .05, -1, 1) + .02 * np.sin(2 * np.pi * l.r.uniform(5, 7) * np.arange(l.n(long)) / SR))
        voice = cords(l, pitch, .025, l.r.uniform(.15, .5), .1) + l.noise(long, 900, 9000) * .6
        a = [(780 * size, 170, 1), (1240 * size, 190, .75), (2650 * size, 320, .5), (3500 * size, 400, .3)]
        o = [(480 * size, 140, 1), (880 * size, 160, .55), (2500 * size, 300, .2), (3400 * size, 400, .12)]
        x = mouth(voice, [(0, o), (.16, a), (.75, a), (1, o)], .025)
        x = np.tanh(x / np.abs(x).max() * 2.2) * l.curve(long, [(0, 0), (.09, .9), (.35, 1), (.75, .8), (1, 0)])
        put(out, x, l.r.uniform(0, .16) if k else 0, l.r.uniform(.55, 1))
    # Otwarta przestrzeń: słabe odbicie od lasu.
    y = l.room(out, 1.1, .2, 250, 3000)
    put(y, l.shape(out, 250, 1800), .19, .16)
    return y[:l.n(3.2)]


made = dict(hammer=hammer, pickup=pickup, eat=eat, jaguar=jaguar, warcry=warcry)
if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for name, make in made.items():
        x = finish(make(Lab(zlib.crc32(name.encode()))), .85, False)[0]
        with wave.open(str(folder / f"{name}.wav"), "wb") as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x * 32767).astype("<i2").tobytes())
