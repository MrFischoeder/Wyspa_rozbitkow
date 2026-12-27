"""Paczka 2 dźwięków do wyboru: poprawione jedzenie, picie i okrzyk oraz pięć nowych, każdy w trzech wersjach. Uruchom: python3 tools/sounds/runda7.py <folder>. Wymaga numpy i ffmpeg.

Żeby nie brzmiało sztucznie, nie ma tu czystych tonów: wszystko to szum i impulsy, które pobudzają prawdziwe rezonanse (usta, gardło, butelkę). Filtry działają w przód jak w naturze, więc uderzenie nigdy nie ma cichego echa przed sobą."""
from pathlib import Path

_five = (Path(__file__).parent / "runda5.py").read_text()
_main = _five.rindex('\nif __name__')
exec(_five[:_main])
batch.clear()


def ring_out(x, bands, tail=.08):
    """Stałe rezonanse (środek, szerokość, siła) jako gasnące drgania po każdym impulsie."""
    t = np.arange(int(tail * SR)) / SR
    h = sum(a * w * (-1) ** k * np.exp(-np.pi * w * t) * np.sin(TAU * f * t) for k, (f, w, a) in enumerate(bands))
    size = len(x) + len(h)
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(h, size), size)[:len(x)]


def cavity(x, freq, width):
    """Jeden rezonans, którego wysokość zmienia się w czasie: gardło, szyjka butelki, bąbel."""
    out, a, b, r = np.zeros(len(x)), 0.0, 0.0, np.exp(-np.pi * width / SR)
    turn = 2 * r * np.cos(TAU * freq / SR) * np.ones(len(x))
    for i, v in enumerate(x):
        a, b = v * (1 - r) + turn[i] * a - r * r * b, a
        out[i] = a
    return out


def soft(x, limit=1.6):
    return np.tanh(level(x) * limit) / np.tanh(limit)


# ---------- Jedzenie ----------
def fracture(l, long, cracks, hard):
    """Kęs pęka kilka razy, a za każdym pęknięciem idzie lawina drobnych. Siła pęknięć jest bardzo nierówna, jak naprawdę."""
    x = np.zeros(l.n(long))
    at = .002
    for k in range(cracks):
        big = l.r.uniform(.5, 1) * (1 if k == 0 else .75)
        for _ in range(int(l.r.uniform(14, 34))):
            t = at + l.r.exponential(.011)
            size = l.r.uniform(.0008, .0045)
            burst = l.r.standard_normal(l.n(size * 3)) * np.exp(-np.arange(l.n(size * 3)) / (size * SR))
            put(x, burst, t, big * min(1, .12 * (1 + l.r.pareto(1.4))))
        at += l.r.uniform(.012, .05)
    jaw = [(l.r.uniform(260, 420), 260, .9), (l.r.uniform(900, 1300), 700, .7), (l.r.uniform(2300, 3100), 1500, .5 * hard), (l.r.uniform(4800, 6400), 3000, .4 * hard)]
    return soft(ring_out(x, jaw, .03) + x * .1 * hard, 1.8)


def sticky(l, long, count, top=3800):
    """Mokre odklejanie języka i policzków: nierówne, maleńkie mlaśnięcia bez żadnego tonu."""
    x = np.zeros(l.n(long))
    where = np.sort(l.r.beta(1.6, 2.4, count)) * long * .9
    for t in where:
        d = l.r.uniform(.0006, .0025)
        put(x, l.r.standard_normal(l.n(d * 4)) * np.exp(-np.arange(l.n(d * 4)) / (d * SR)), t, min(1, .15 * (1 + l.r.pareto(1.6))))
    hush = l.noise(long, 300, 2600, -1) * l.curve(long, [(0, 0), (.3, 1), (1, 0)]) * l.drift(long, .015, .1, 1) * .35
    wet = ring_out(x + hush, [(l.r.uniform(450, 620), 220, 1), (l.r.uniform(1300, 1750), 420, .8), (l.r.uniform(2600, 3100), 800, .35)], .04)
    return soft(l.shape(wet, 150, top), 1.4)


BITES = [(0, 1), (.34, .72), (.62, .58), (.9, .45)]


def meal(l, first, rest, wet, top, end=None):
    out = np.zeros(l.n(1.45))
    for k, (at, g) in enumerate(BITES):
        at += l.r.uniform(-.018, .018) if k else 0
        put(out, fracture(l, .24 if k == 0 else .17, *(first if k == 0 else rest)), at, g)
        if wet:
            put(out, sticky(l, .24, int(20 * wet)), at + .07, g * .5 * wet ** .5)
    if end:
        put(out, *end)
    # Pierwszy kęs słychać z zewnątrz, a żucie przez zamknięte usta.
    cut = int(.27 * SR)
    chew = l.shape(out, 90, top)
    fade = np.clip((np.arange(len(out)) - cut) / 1500, 0, 1)
    return l.room(out * (1 - fade) + chew * fade, .16, .06, 200, 3500)[:l.n(1.6)]


item("eat", "Jedzenie", "Rytm z wersji A, która Ci się podobała, ale chrupanie złożone z tysięcy nierównych pęknięć zamiast równych trzasków.",
     A=("Twarde: orzech, głośne chrupanie", lambda l: meal(l, (6, 1), (3, .8), .35, 6500)),
     B=("To samo z zamkniętymi ustami, ciszej i głucho", lambda l: meal(l, (4, .6), (3, .35), .5, 2200)),
     C=("Soczyste: owoc albo mięso, z przełknięciem", lambda l: meal(l, (3, .7), (2, .3), 1.3, 3400, (swallow(l, 330), 1.18, .6))))


# ---------- Picie ----------
def swallow(l, f, long=.2):
    """Przełknięcie: gardło zamyka się z cichym kliknięciem, płyn przelatuje, a krtań wraca z mokrym „lk”."""
    x = l.noise(long, 120, 2500, -1) * l.curve(long, [(0, 0), (.1, .5), (.3, .22), (.6, .3), (1, 0)])
    for t, g in [(.012, 1), (l.r.uniform(.1, .125), 1.5)]:
        for _ in range(4):
            put(x, l.r.standard_normal(60) * np.exp(-np.arange(60) / 14), t + l.r.exponential(.004), g * l.r.uniform(.6, 1.6))
    path = l.curve(long, [(0, f * 1.5), (.3, f * .85), (.55, f * .95), (.8, f * 1.9), (1, f * 2)])
    y = level(cavity(x, path, 95)) + level(cavity(x, path * 2.6, 240)) * .6
    put(y, sticky(l, .12, 9, 3200), .085, .5)
    return soft(l.shape(y, 140, 3400), 1.7) * l.curve(long, [(0, 1), (.8, 1), (1, 0)])


def glug(l, f, long=.21):
    """Bąbel powietrza wpada do butelki: „gul”. Szyjka odzywa się raz mocno, a woda dochlupuje."""
    x = l.noise(long, 80, 3000, -1.4) * l.curve(long, [(0, 0), (.06, 1), (.35, .25), (1, 0)]) * .8
    put(x, l.r.standard_normal(160) * np.exp(-np.arange(160) / 45), .008, 2.2)
    path = l.curve(long, [(0, f * .72), (.25, f), (.6, f * 1.22), (1, f * 1.3)])
    y = level(cavity(x, path, 60)) + level(cavity(x, path * 2.15, 170)) * .35 + level(cavity(x, l.curve(long, [(0, 900), (.4, 1300), (1, 1500)]), 380)) * .34
    return soft(y, 1.5) * l.curve(long, [(0, 1), (.7, .8), (1, 0)])


def sigh(l, long=.5):
    """Wydech po piciu, sam oddech bez głosu."""
    x = l.noise(long, 250, 8000, -.8) * l.curve(long, [(0, 0), (.12, 1), (.5, .5), (1, 0)])
    return level(ring_out(x, [(700, 260, 1), (1180, 300, .7), (2500, 500, .4), (3600, 900, .3)]) + x * .3)


def lap(l, long, count):
    """Woda porusza się w naczyniu."""
    x = l.noise(long, 250, 3500, -1.3) * l.drift(long, .035, 0, 1) ** 2 * l.curve(long, [(0, 0), (.2, 1), (.8, .8), (1, 0)])
    for _ in range(count):
        n, f = l.n(l.r.uniform(.03, .07)), l.r.uniform(420, 1500)
        put(x, level(cavity(l.r.standard_normal(n) * np.exp(-np.arange(n) / 120), np.linspace(f, f * 1.5, n), 130)), l.r.random() * long * .85, l.r.uniform(.04, .22))
    return level(x)


def beatless(l, start, gap, count):
    at = start
    for _ in range(count):
        yield at
        at += gap * l.r.uniform(.88, 1.14)


item("drink", "Picie", "Bez czystych tonów: przełykanie i „gul gul” z prawdziwego gardła i szyjki butelki.",
     A=("Przełykanie: trzy wyraźne łyki", lambda l: lay(1.5, l, *[(swallow(l, 330 + l.r.uniform(-30, 40), .22), at, 1 - k * .1) for k, at in enumerate(beatless(l, .02, .42, 3))], (lap(l, 1.1, 8), .05, .07))),
     B=("Gul, gul, gul: duszkiem z butelki", lambda l: lay(1.6, l, *[(glug(l, 330 + k * 22 + l.r.uniform(-14, 14)), at, .95 - k * .06) for k, at in enumerate(beatless(l, .02, .225, 6))], (lap(l, 1.45, 14), 0, .13))),
     C=("Gul gul, łyk i ulga", lambda l: lay(1.75, l, *[(glug(l, 340 + k * 26), at, .85) for k, at in enumerate(beatless(l, .02, .23, 3))], (lap(l, .75, 8), 0, .12), (swallow(l, 340, .22), .78, 1), (sigh(l), 1.12, .28))))


# ---------- Okrzyk kanibali ----------
HU = [(360, 90, 1), (820, 110, .75), (2250, 200, .22), (3100, 260, .16), (3900, 350, .08)]
HA = [(760, 130, 1), (1260, 150, .85), (2550, 220, .45), (3350, 280, .32), (4200, 400, .15)]
OH = [(520, 110, 1), (930, 120, .75), (2400, 220, .3), (3200, 280, .2), (4000, 380, .1)]


def bark(l, long, base, shapes, grit, puff=.07):
    """Jeden mężczyzna krzyczy jedną sylabę. Najpierw samo „h”, potem głos, który się łamie i opada."""
    n, start = l.n(long), int(puff * SR)
    peak = l.r.uniform(.18, .34)
    pitch = base * l.curve(long, [(0, .82), (peak, l.r.uniform(1.16, 1.34)), (.7, 1), (1, l.r.uniform(.58, .74))]) * (1 + .03 * l.drift(long, .025, -1, 1))
    x, at, k, breathy = np.zeros(n), float(start), 0, np.zeros(n)
    while at < n - 400:
        period = SR / pitch[int(at)] * (1 + .018 * l.r.standard_normal())
        m, close = int(period), int(period * l.r.uniform(.3, .42))
        u = np.arange(m)
        flow = np.where(u < close, .5 - .5 * np.cos(np.pi * u / close), np.where(u < close * 1.45, np.cos(np.pi * (u - close) / (close * .9)), 0)).clip(0)
        pulse = np.diff(flow, append=0)
        i = int(at)
        end = min(n, i + m)
        x[i:end] += pulse[:end - i] * l.r.uniform(.82, 1) * (1 - grit * (k % 2) * l.r.uniform(.3, 1))
        breathy[i:end] += flow[:end - i]
        at, k = at + period, k + 1
    # W krzyku struny domykają się gwałtownie, więc górne tony są mocne.
    x = level(level(x) + 7 * np.diff(level(x), prepend=0)) * l.curve(long, [(0, 0), (.12, .3), (.3, 1), (.6, .8), (1, 0)])
    air = l.noise(long, 500, 9000, -.4) * (l.curve(long, [(0, 0), (.1, 1), (.3, .25), (1, .08)]) + breathy * .5 * l.curve(long, [(0, 0), (.3, 1), (1, .2)]))
    size, out = l.r.uniform(.9, 1.13), np.zeros(n)
    for k, bands in enumerate(shapes):
        part = ring_out(x + air * .32, [(f * size, w, a) for f, w, a in bands], .06)
        fade = np.linspace(0, 1, n)
        out += part if len(shapes) == 1 else part * (1 - fade if k == 0 else fade)
    # Krzyk na całe gardło: struny i usta się przesterowują.
    y = np.tanh(level(out) * l.r.uniform(1.5, 3))
    return y * l.curve(long, [(0, 1), (.8, .9), (1, 0)])


def gang(l, men, long, spread, shapes, lift_, grit=(.05, .5)):
    out = np.zeros(l.n(long * 1.25 + spread * 5 + .15))
    for who in range(men):
        # Każdy ma własny głos, taki sam w każdej sylabie.
        r = np.random.default_rng(900 + who)
        base, far = r.uniform(108, 172) * lift_, r.uniform(0, 1)
        y = bark(l, long * l.r.uniform(.85, 1.2), base, shapes, r.uniform(*grit))
        y = l.shape(y, 160, 7500 - 4500 * far, 1)
        put(out, y, abs(l.r.normal(0, spread)) + far * .02, 1 - .55 * far)
    return level(out)


def forest(l, x, secs):
    """Plaża i ściana dżungli: kilka rozproszonych odbić zamiast pogłosu jak w sali."""
    y = np.zeros(l.n(secs))
    put(y, x, 0)
    for _ in range(7):
        put(y, l.shape(x, 250, l.r.uniform(1100, 2600), 1), l.r.uniform(.05, .32), l.r.uniform(.05, .13))
    return l.room(y, .9, .07, 300, 2400)[:l.n(secs)]


def stomp(l):
    return level(l.noise(.3, 50, 260, -.6) * l.env(.3, .004, .05) * 2 + l.noise(.3, 250, 2200, -1) * l.env(.3, .002, .03))


item("warcry", "Okrzyk kanibali", "Ten sam „hu! hu! ha!”, ale każdy krzyczy własnym głosem: zaczyna od wydechu, łamie się i nie trafia równo z resztą.",
     A=("Kilku mężczyzn z bliska", lambda l: forest(l, lay(2.0, l, (gang(l, 6, .27, .012, [HU], 1.02), 0, .85), (gang(l, 6, .27, .012, [HU], 1.05), .5, .9), (gang(l, 7, .6, .018, [HA, OH], 1.32), 1.0, 1)), 2.4)),
     B=("Cała banda, z tupnięciem przy każdym okrzyku", lambda l: forest(l, lay(2.1, l, *[(stomp(l), at + d, .45) for at in (.03, .55, 1.07) for d in (0, .018, .03)], (gang(l, 14, .27, .022, [HU], 1.02), 0, .8), (gang(l, 14, .27, .022, [HU], 1.05), .52, .85), (gang(l, 16, .7, .03, [HA, OH], 1.3), 1.04, 1)), 2.6)),
     C=("Wódz woła „hu! hu!”, a banda odkrzykuje „ha!”", lambda l: forest(l, lay(2.1, l, (bark(l, .27, 150, [HU], .45), 0, .7), (bark(l, .27, 158, [HU], .45), .48, .75), (gang(l, 13, .75, .03, [HA, OH], 1.34, (.1, .6)), .98, 1)), 2.6)))


# ---------- Nowe rzeczy ----------
def stream(l, long, thick, f0, f1):
    """Strumień wody wpada do naczynia, które się napełnia, więc wszystko brzmi coraz wyżej."""
    n, go = l.n(long), l.curve(long, [(0, 0), (.08, 1), (.88, .9), (1, 0)])
    x = l.noise(long, 300, 6000, -.9) * l.drift(long, .02, .5, 1) * .5
    for _ in range(int(long * thick)):
        d = l.r.uniform(.004, .016)
        put(x, l.noise(d * 3, 400, 5000, -.6) * l.env(d * 3, .0008, d / 2), l.r.random() * (long - .05), min(2.5, .4 * (1 + l.r.pareto(2))))
    x *= go
    rise = np.linspace(f0, f1, n) * l.drift(long, .05, .94, 1.06)
    return level(level(cavity(x, rise, 110)) + level(cavity(x, rise * 2.7, 260)) * .6 + level(x) * .5)


item("pour", "Nalewanie wody", "Napełnianie naczynia, wlewanie do beczki i podlewanie.",
     A=("Do butelki: wąsko i coraz wyżej", lambda l: stream(l, 1.5, 150, 420, 1050)),
     B=("Do beczki: szeroko i głęboko", lambda l: l.room(lay(1.7, l, (stream(l, 1.5, 260, 230, 330), 0, 1), (lap(l, 1.6, 26), .1, .35)), .4, .12, 150, 1800)[:l.n(1.9)]),
     C=("Chlust i kapanie", lambda l: lay(1.5, l, (stream(l, .6, 320, 380, 620), 0, 1), (lap(l, .7, 16), .35, .4), *[(glug(l, 700 + 90 * k, .09), .82 + k * .2, .22) for k in range(3)])))


def fry(l, long, density, top):
    x = l.noise(long, 1800, top, -.2) * l.drift(long, .02, .35, 1) * l.drift(long, .3, .6, 1) * .35
    for _ in range(int(long * density)):
        d = l.r.uniform(.0005, .003)
        put(x, l.r.standard_normal(l.n(d * 4)) * np.exp(-np.arange(l.n(d * 4)) / (d * SR)), l.r.random() * (long - .03), min(1.4, .05 * (1 + l.r.pareto(1.3))))
    return l.shape(x, 700, top, 1) * l.curve(long, [(0, 0), (.06, 1), (.8, .8), (1, 0)])


item("sizzle", "Skwierczenie", "Mięso i ryba nad ogniem.",
     A=("Spokojne skwierczenie", lambda l: fry(l, 2.4, 170, 9000)),
     B=("Tłuszcz kapie na żar", lambda l: lay(2.6, l, (fry(l, 2.5, 110, 8000), 0, .6), *[(level(l.noise(.5, 1500, 9000) * l.env(.5, .004, .11) * l.drift(.5, .01, .3, 1)), t, .7) for t in (.35, 1.15, 1.8)])),
     C=("Mocno, z trzaskaniem", lambda l: fry(l, 2.4, 420, 11000)))


def flare(l, long, points, lo=70, hi=1400):
    """Płomień bucha: niski, falujący podmuch."""
    return level(l.noise(long, lo, hi, -1.2) * l.curve(long, points) * l.drift(long, .035, .35, 1))


def snaps(l, long, count, lead=0.0):
    x = np.zeros(l.n(long))
    for _ in range(count):
        d = l.r.uniform(.0008, .004)
        put(x, ring_out(l.r.standard_normal(l.n(.03)) * np.exp(-np.arange(l.n(.03)) / (d * SR)), [(l.r.uniform(700, 1500), 500, 1), (l.r.uniform(2500, 4500), 1400, .6)], .02), lead + l.r.random() * (long - lead - .04), min(1, .15 * (1 + l.r.pareto(1.5))))
    return level(x)


item("ignite", "Rozpalenie ognia", "Gdy ognisko, piec albo pochodnia zajmie się ogniem.",
     A=("Miękkie „fuuch” i trzask drewna", lambda l: lay(1.7, l, (flare(l, 1.5, [(0, 0), (.18, 1), (.45, .5), (1, 0)]), 0, 1), (snaps(l, 1.5, 26, .25), .1, .55))),
     B=("Iskra, a po chwili płomień", lambda l: lay(1.8, l, (snaps(l, .12, 9), 0, .8), (snaps(l, .12, 9), .22, .9), (flare(l, 1.3, [(0, 0), (.22, 1), (.5, .45), (1, 0)]), .42, 1), (snaps(l, 1.1, 16), .6, .4))),
     C=("Szybki podmuch, na pochodnię", lambda l: lay(1.0, l, (flare(l, .85, [(0, 0), (.12, 1), (.35, .35), (.5, .5), (1, 0)], 90, 2600), 0, 1), (snaps(l, .7, 9), .1, .3))))


def cloth(l, long, lo, hi, step):
    x = l.noise(long, lo, hi, -.5) * l.drift(long, step, .02, 1) ** 1.5 * l.curve(long, [(0, 0), (.2, 1), (.7, .7), (1, 0)])
    return level(x)


item("bandage", "Bandaż", "Opatrywanie rany.",
     A=("Rozdarcie materiału i owinięcie", lambda l: lay(1.4, l, (level(ticks(l, .34, 420 * l.curve(.34, [(0, .5), (1, 1)]), l.curve(.34, [(0, 0), (.15, .7), (.9, 1), (1, 0)]), .5, .003) + cloth(l, .34, 900, 9000, .01) * .3), 0, .9), (cloth(l, .4, 400, 3200, .03), .5, .6), (cloth(l, .4, 350, 2800, .03), .92, .5))),
     B=("Samo owijanie: trzy miękkie ruchy", lambda l: lay(1.4, l, (cloth(l, .36, 400, 3400, .03), 0, 1), (cloth(l, .36, 380, 3000, .03), .42, .85), (cloth(l, .42, 330, 2600, .03), .84, .8))),
     C=("Owinięcie i zaciśnięcie węzła", lambda l: lay(1.2, l, (cloth(l, .4, 400, 3200, .03), 0, .9), (cloth(l, .16, 700, 5200, .012), .55, .9), (pat(l, 260, .02), .7, .5))))


item("click", "Przycisk", "Dotknięcie przycisku w menu i w panelu. Słychać je bez przerwy, więc ma być ledwie słyszalne.",
     A=("Stuknięcie w drewno", lambda l: lay(.14, l, (level(ring_out(l.r.standard_normal(l.n(.1)) * np.exp(-np.arange(l.n(.1)) / 25), [(620, 160, 1), (1450, 300, .6), (2900, 700, .25)], .05)), .002, 1))),
     B=("Miękko, jak palcem po skórze", lambda l: lay(.14, l, (level(ring_out(l.r.standard_normal(l.n(.1)) * np.exp(-np.arange(l.n(.1)) / 60), [(330, 200, 1), (900, 500, .4)], .05)), .002, 1))),
     C=("Kamyk o kamyk", lambda l: lay(.14, l, (level(ring_out(l.r.standard_normal(l.n(.1)) * np.exp(-np.arange(l.n(.1)) / 12), [(1900, 180, 1), (3300, 300, .7), (5200, 600, .4)], .05)), .002, 1))))

# ---------- Ptaki morskie ----------
def cry(l, long, path, rough=.25, nasal=2500, breath_=.12):
    """Krzyk ptaka: jeden głos z wieloma alikwotami, który załamuje się i chrypi. `path` to wysokość w hercach."""
    n, pitch = l.n(long), l.curve(long, path) * (1 + .02 * l.drift(long, .012, -1, 1))
    turn = TAU * np.cumsum(pitch) / SR
    y = np.zeros(n)
    for k in range(1, 11):
        f = pitch * k
        loud = (.35 / k + 1.1 * np.exp(-((f - nasal) / 900) ** 2) + .4 * np.exp(-((f - nasal * 1.9) / 1100) ** 2)) * (f < 11000)
        y += loud * np.sin(turn * k + l.r.uniform(0, TAU))
    # Chrypka: krtań ptaka drga nierówno, więc głos szybko się rwie.
    y *= 1 - rough * (.5 + .5 * np.sin(TAU * np.cumsum(l.drift(long, .03, 55, 95)) / SR)) * l.drift(long, .04, .3, 1)
    y += l.noise(long, 1200, 9000, -.6) * breath_ * level(np.abs(y) + .01)
    return np.tanh(level(y) * 1.5) * l.curve(long, [(0, 0), (.08, 1), (.6, .85), (1, 0)])


def keow(l, f, long=.42):
    """Pojedyncze, przeciągłe „kjaau”: szybko w górę i długo w dół."""
    f *= l.r.uniform(.94, 1.06)
    return cry(l, long * l.r.uniform(.9, 1.12), [(0, f * .72), (.16, f * 1.3), (.4, f * 1.16), (1, f * .74)])


def laugh(l, f, count):
    """„Ha-ha-ha” mewy: krótkie, coraz szybsze i niższe okrzyki."""
    out, at = np.zeros(l.n(.24 * count + .3)), 0
    for k in range(count):
        put(out, cry(l, .15, [(0, f * .8), (.25, f * 1.22), (1, f * .82)], .35), at, 1 - .05 * k)
        at += .215 - .008 * k
        f *= .985
    return level(out)


def clatter(l, long, pace, f):
    """Klekotanie długiego dzioba."""
    x, at = np.zeros(l.n(long)), .01
    while at < long - .06:
        n = l.n(.03)
        put(x, ring_out(l.r.standard_normal(n) * np.exp(-np.arange(n) / 22), [(f * l.r.uniform(.95, 1.05), 170, 1), (f * 2.4, 420, .6), (f * 4.3, 900, .25)], .03), at, l.r.uniform(.55, 1))
        at += l.r.uniform(.85, 1.15) / pace
    return level(x) * l.curve(long, [(0, .4), (.3, 1), (.8, .8), (1, .2)])


def groan(l, long, f):
    """Niski, gardłowy pomruk dużego ptaka."""
    return cry(l, long, [(0, f * .8), (.3, f * 1.15), (1, f * .8)], .75, 1100, .3)


def shore(l, x, secs):
    """Otwarta przestrzeń: prawie bez echa, a z daleka giną wysokie tony."""
    y = np.zeros(l.n(secs))
    put(y, l.shape(x, 300, 7000, 1), 0)
    for _ in range(4):
        put(y, l.shape(x, 400, 2400, 1), l.r.uniform(.12, .4), .06)
    return y


item("gull", "Mewa", "Krzyk mewy, która właśnie leci albo siedzi obok. Zastąpi obecną mewę.",
     A=("Dwa przeciągłe okrzyki", lambda l: shore(l, lay(1.5, l, (keow(l, 1000), 0, 1), (keow(l, 960, .5), .62, .85)), 1.8)),
     B=("Śmiech mewy: „ha-ha-ha”", lambda l: shore(l, lay(2.4, l, (keow(l, 980, .5), 0, .9), (laugh(l, 1010, 7), .55, 1)), 2.6)),
     C=("Krótkie skrzeknięcie przy podrywaniu", lambda l: shore(l, lay(.8, l, (cry(l, .2, [(0, 900), (.2, 1450), (1, 1000)], .5), 0, 1), (cry(l, .16, [(0, 950), (.2, 1380), (1, 980)], .5), .27, .8)), 1.0)))


def flock(l, secs, birds):
    out = np.zeros(l.n(secs))
    for _ in range(birds):
        f, far, at = l.r.uniform(820, 1250), l.r.uniform(.15, 1), l.r.uniform(0, secs - .9)
        one = keow(l, f) if l.r.random() < .65 else laugh(l, f, int(l.r.integers(2, 4)))
        put(out, l.shape(one, 350, 2500 + 5000 * far, 1), at, far)
    return level(out)


item("gulls", "Stado mew", "Kilka mew naraz: gdy stado kołuje nad plażą albo zrywa się spod nóg.",
     A=("Kilka mew z daleka", lambda l: shore(l, flock(l, 3.0, 7), 3.3)),
     B=("Całe stado zrywa się do lotu, słychać skrzydła", lambda l: shore(l, lay(2.6, l, (flock(l, 2.4, 13), 0, 1), *[(l.noise(.09, 250, 2600, -1) * l.env(.09, .02, .03), .02 + k * .083 + l.r.uniform(0, .02), .8 * .9 ** k) for k in range(15)]), 2.8)),
     C=("Mewy kłócą się o rybę", lambda l: shore(l, lay(2.4, l, (laugh(l, 1100, 5), 0, 1), (laugh(l, 940, 5), .35, .9), (keow(l, 1180), .95, .9), (laugh(l, 1040, 4), 1.2, .8)), 2.7)))


item("frigate", "Fregata i albatros", "Duże ptaki odzywają się rzadko i nisko: klekoczą dziobem i pomrukują.",
     A=("Fregata: szybkie klekotanie dziobem", lambda l: shore(l, clatter(l, 1.2, 19, 820), 1.5)),
     B=("Fregata: klekot z gardłowym pomrukiem", lambda l: shore(l, lay(1.6, l, (clatter(l, 1.3, 14, 700), 0, .8), (groan(l, .9, 260), .25, .8)), 1.9)),
     C=("Albatros: przeciągły jęk i dwa stuknięcia dzioba", lambda l: shore(l, lay(1.7, l, (groan(l, .85, 340), 0, 1), (clatter(l, .28, 9, 560), 1.0, .8)), 2.0)))


exec(_five[_main:])
