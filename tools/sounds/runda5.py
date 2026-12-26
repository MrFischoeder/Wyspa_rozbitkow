"""Paczka 1 dźwięków do wyboru: dziesięć rzeczy, każda w trzech wersjach, wszystko z obliczeń. Uruchom: python3 tools/sounds/runda5.py <folder>. Wymaga numpy i ffmpeg."""
from pathlib import Path

_four = (Path(__file__).parent / "runda4.py").read_text()
exec(_four[:_four.rindex('\nif __name__')])

TAU = 2 * np.pi
batch = []


def item(name, title, note, **versions):
    batch.append((name, title, note, versions))


def ticks(l, secs, rate, count_curve=None, wobble=.12, long=.004):
    """Zęby piły albo skrzypiące zawiasy: krótkie szarpnięcia, `rate` to ich liczba na sekundę w czasie."""
    out, at = np.zeros(l.n(secs)), 0.0
    while at < len(out) - 1:
        put(out, l.noise(long, 300, 9000) * l.env(long, .0003, long / 3), at / SR, l.r.uniform(.5, 1))
        at += SR / max(4, rate[int(at)]) * (1 + wobble * l.r.standard_normal())
    return out if count_curve is None else out * count_curve


def body(x, bands, floor=.03):
    """Przepuszcza przez drewno, blachę albo skrzynię: stałe pasma."""
    return mouth(x, [(0, bands), (1, bands)], floor)


def lay(secs, l, *parts):
    out = np.zeros(l.n(secs))
    for x, at, g in parts:
        put(out, x, at, g)
    return out


def level(x):
    return x / (np.abs(x).max() + 1e-9)


# ---------- Podniesienie rzeczy ----------
def rustle(l, long, lo, hi, points):
    return level(l.noise(long, lo, hi, -.6) * l.curve(long, points) * l.drift(long, .02, .3, 1) + grains(l, long, int(260 * long), lo * 1.4, hi * 1.3, points, .009) * .5)


def pat(l, f, long=.05):
    return level(l.noise(.25, f * .5, f * 2.6, -.5) * l.env(.25, .003, long) + l.modes(.25, [f, f * 2.1, f * 3.7], [long * .6, long * .4, long * .25], [1, .5, .25]) * .3)


SWELL, FALL = [(0, 0), (.4, 1), (1, 0)], [(0, 0), (.15, 1), (1, 0)]
item("pickup", "Podniesienie rzeczy", "Słychać je bardzo często, więc ma być krótkie i ciche.",
     A=("Szybki chwyt i klepnięcie w torbę", lambda l: lay(.5, l, (rustle(l, .16, 700, 4500, SWELL), 0, .55), (pat(l, 170), .15, 1), (rustle(l, .14, 500, 3000, FALL), .19, .35))),
     B=("Miękka skóra, prawie bez stuku", lambda l: lay(.6, l, (rustle(l, .3, 300, 2400, SWELL), 0, .8), (pat(l, 120, .07), .22, .5), (rustle(l, .2, 250, 1800, FALL), .3, .5))),
     C=("Krótkie „pyk” w dłoni", lambda l: lay(.3, l, (level(l.modes(.2, [420, 980, 1640], [.022, .013, .008], [1, .5, .25])), .01, .8), (pat(l, 210, .03), .008, .7), (rustle(l, .12, 900, 5000, FALL), .04, .22))))


# ---------- Jedzenie ----------
def crunch(l, long, count, lo, hi):
    c = [(0, .4), (.12, 1), (.45, .5), (1, 0)]
    return level(grains(l, long, count, lo, hi, c, .007) * 1.5 + grains(l, long, count // 3 + 1, lo * .4, lo * 1.6, c, .016) * 1.2 + l.noise(long, 120, 480) * l.env(long, .004, long / 5) * .5)


def smack(l, long, wet):
    x = mouth(l.noise(long, 200, 4500, -.9) * l.curve(long, [(0, 0), (.25, 1), (.6, .35), (1, 0)]), [(0, [(400, 260, 1), (1050, 300, .7), (2400, 600, .25)]), (1, [(620, 300, 1), (1600, 400, .8), (2900, 700, .25)])])
    x = level(x)
    for _ in range(int(wet * 16)):
        f, d = l.r.uniform(500, 1500), l.r.uniform(.01, .026)
        put(x, l.sweep(l.curve(d, [(0, f), (1, f * l.r.uniform(1.3, 2))]), np.sin(np.linspace(0, np.pi, l.n(d)))), l.r.random() * long * .8, l.r.uniform(.05, .3) * wet)
    return level(x)


item("eat", "Jedzenie", "Gdy postać coś zje.",
     A=("Twarde: orzech, kokos", lambda l: lay(1.25, l, (crunch(l, .2, 130, 1500, 7000), 0, 1), (crunch(l, .15, 60, 1200, 5500), .34, .7), (crunch(l, .14, 45, 1100, 5000), .62, .55), (crunch(l, .13, 35, 1000, 4500), .9, .42), (smack(l, .2, .3), .98, .2))),
     B=("Miękkie i soczyste: owoc, ryba", lambda l: lay(1.3, l, (crunch(l, .1, 25, 900, 3500), 0, .45), (smack(l, .28, 1), .04, 1), (smack(l, .25, .9), .42, .75), (smack(l, .24, .8), .74, .6), (smack(l, .22, .7), 1.03, .42))),
     C=("Jeden kęs i przełknięcie", lambda l: lay(.95, l, (crunch(l, .18, 90, 1200, 6000), 0, 1), (smack(l, .24, .6), .25, .5), (gulp(l, 210), .62, .7))))


# ---------- Picie ----------
def gulp(l, f, long=.17):
    p = l.curve(long, [(0, f * 1.5), (.35, f * .8), (1, f * 1.9)])
    x = l.sweep(p, l.curve(long, [(0, 0), (.15, 1), (.5, .5), (.75, .8), (1, 0)])) + l.sweep(p * 2.02, l.curve(long, [(0, 0), (.2, .35), (1, 0)]))
    return level(x + l.noise(long, 200, 1400, -1) * l.curve(long, [(0, 0), (.12, .9), (.4, .15), (.8, .4), (1, 0)]) * .9)


def breath(l, long=.45):
    return level(mouth(l.noise(long, 400, 7000, -.6) * l.curve(long, [(0, 0), (.15, 1), (1, 0)]), [(0, [(750, 250, 1), (1250, 300, .8), (2700, 700, .4)]), (1, [(550, 250, 1), (1050, 300, .6), (2500, 700, .3)])]))


def slosh(l, long, f0, f1, count):
    x = l.noise(long, 300, 2600, -.8) * l.curve(long, [(0, 0), (.3, .7), (1, 0)]) * l.drift(long, .04, .2, 1)
    for _ in range(count):
        f, d = l.r.uniform(f0, f1), l.r.uniform(.02, .06)
        put(x, l.sweep(l.curve(d, [(0, f), (1, f * 1.6)]), np.sin(np.linspace(0, np.pi, l.n(d))) ** 2), l.r.random() * long * .85, l.r.uniform(.05, .3))
    return level(x)


item("drink", "Picie", "Woda z butelki, kokosa albo źródła.",
     A=("Trzy łyki i westchnienie", lambda l: lay(1.6, l, (gulp(l, 230), 0, 1), (gulp(l, 215), .34, .95), (gulp(l, 240), .68, .9), (breath(l), 1.02, .3))),
     B=("Bulgotanie w butelce", lambda l: lay(1.5, l, *[(gulp(l, 300 + 28 * k, .12), .05 + k * .2, .9 - k * .05) for k in range(6)], (slosh(l, 1.35, 500, 1100, 26), 0, .3))),
     C=("Łapczywie, dłonią ze źródła", lambda l: lay(1.4, l, (slosh(l, .4, 700, 1900, 18), 0, .8), (gulp(l, 220, .14), .36, 1), (gulp(l, 235, .14), .6, .9), (slosh(l, .35, 700, 1900, 14), .82, .6), (gulp(l, 225, .14), 1.14, .9))))


# ---------- Piła ----------
def rip(l, long, speed, bands, raw):
    """Jeden ruch piły: zęby szarpią drewno, a drewno brzmi."""
    go = l.curve(long, [(0, 0), (.2, 1), (.75, .9), (1, 0)])
    x = ticks(l, long, speed * (.35 + .65 * go), go, .08, .006)
    return level(level(body(x, bands)) + l.noise(long, 1500, 8000, -.4) * go * raw * (0.4 + level(np.convolve(np.abs(x), np.hanning(180) / 90, "same"))))


PLANK = [(420, 160, 1), (980, 260, .8), (2100, 500, .55), (3900, 1100, .3)]
item("saw", "Piła", "Jeden ruch tam i z powrotem przy piłowaniu kłody.",
     A=("Ręczna piła, suche drewno", lambda l: lay(.85, l, (rip(l, .36, 150, PLANK, .9), 0, 1), (rip(l, .32, 125, PLANK, .7), .44, .6))),
     B=("Gruba kłoda, głębiej i wolniej", lambda l: lay(1.05, l, (rip(l, .5, 85, [(230, 110, 1), (560, 180, .8), (1300, 400, .5), (2600, 900, .25)], .55), 0, 1), (rip(l, .42, 72, [(210, 110, 1), (520, 180, .8), (1200, 400, .45), (2400, 900, .2)], .45), .57, .65))),
     C=("Drobne zęby, ostrzej i szybciej", lambda l: lay(.6, l, (rip(l, .25, 260, [(700, 260, .8), (1700, 500, 1), (3600, 1200, .7), (6200, 1800, .4)], 1.1), 0, 1), (rip(l, .23, 230, [(650, 260, .8), (1600, 500, 1), (3300, 1200, .6), (6000, 1800, .3)], .9), .3, .7))))


# ---------- Łopata ----------
def scrape(l, long, lo, hi, grit):
    c = [(0, 0), (.12, 1), (.6, .6), (1, 0)]
    return level(l.noise(long, lo, hi, -.5) * l.curve(long, c) * l.drift(long, .015, .35, 1) + grains(l, long, int(grit * long), lo * 1.5, hi * 1.3, c, .008) * .8)


def crumbs(l, long, count, lo, hi):
    return level(grains(l, long, count, lo, hi, [(0, .3), (.2, 1), (1, 0)], .014) + l.noise(long, lo, hi, -.8) * l.curve(long, [(0, 0), (.25, .5), (1, 0)]) * .5)


item("shovel", "Łopata", "Kopanie dołu, gliny i studni.",
     A=("Miękka ziemia: wbicie i odrzucenie", lambda l: lay(1.15, l, (pat(l, 95, .07), .01, .8), (scrape(l, .3, 350, 3200, 500), .02, .8), (crumbs(l, .45, 170, 300, 2400), .62, .65), (pat(l, 80, .08), .64, .4))),
     B=("Kamienista ziemia ze zgrzytem", lambda l: lay(1.15, l, (level(l.modes(.3, [1350, 2480, 3900, 5600], [.05, .035, .022, .014], [1, .7, .5, .3])), .02, .3), (scrape(l, .34, 900, 6500, 700), .015, 1), (pat(l, 110, .05), .01, .6), (crumbs(l, .45, 120, 600, 4200), .64, .6))),
     C=("Mokra glina: mlask", lambda l: lay(1.0, l, (pat(l, 85, .09), 0, .9), (scrape(l, .28, 180, 1300, 200), .02, .7), (smack(l, .26, .8), .3, .7), (pat(l, 70, .1), .62, .9))))


# ---------- Kowadło ----------
def ring(l, f, long, bright):
    x = l.modes(long, [f, f * 2.32, f * 3.81, f * 5.57, f * 7.9], [long * .22, long * .17, long * .1, long * .06, long * .035], [.7, 1, .7 * bright, .5 * bright, .35 * bright])
    return level(x + l.noise(long, 1500, 11000) * l.env(long, .0003, .004) * 3 + l.noise(long, 90, 400) * l.env(long, .001, .02) * 1.4)


item("anvil", "Kowadło", "Kucie metalu w kuźni.",
     A=("Czyste, dźwięczne uderzenie", lambda l: l.room(lay(1.4, l, (ring(l, 610, 1.3, 1), .005, 1)), .5, .1, 300, 5000)[:l.n(1.5)]),
     B=("Uderzenie i dwa odbicia młota", lambda l: l.room(lay(1.4, l, (ring(l, 560, 1.2, .9), .005, 1), (ring(l, 575, .7, 1.1), .24, .3), (ring(l, 568, .6, 1.1), .37, .16)), .5, .1, 300, 5000)[:l.n(1.5)]),
     C=("Gorące żelazo: głuchy stuk", lambda l: l.room(lay(.7, l, (ring(l, 430, .45, .45), .005, .8), (pat(l, 150, .045), .005, 1)), .35, .1, 200, 3000)[:l.n(.9)]))


# ---------- Drzwi ----------
def hinge(l, long, lo, hi, bands):
    rate = l.curve(long, [(0, lo), (.35, hi), (.7, hi * .7), (1, lo)]) * l.drift(long, .07, .75, 1.25)
    x = cords(l, rate, .05, .3, .05)
    return level(body(x, bands, .01) * l.curve(long, [(0, 0), (.1, .8), (.5, 1), (.85, .6), (1, 0)]) * l.drift(long, .06, .45, 1))


def shut(l, f):
    return level(l.modes(.4, [f, f * 1.9, f * 3.3, f * 5.2], [.06, .04, .025, .015], [1, .7, .5, .3]) * .5 + l.noise(.4, 60, 500, -.6) * l.env(.4, .002, .04) * 2 + l.noise(.4, 500, 4000) * l.env(.4, .0005, .008))


OLD = [(540, 120, 1), (1150, 180, .9), (2250, 320, .5), (3500, 600, .2)]
item("door", "Drzwi", "Drzwi domu i brama palisady.",
     A=("Skrzypnięcie i zatrzask", lambda l: l.room(lay(1.25, l, (hinge(l, .75, 60, 210, OLD), 0, .6), (shut(l, 130), .84, 1), (pat(l, 480, .012), .93, .35)), .3, .1, 200, 3000)[:l.n(1.45)]),
     B=("Ciężka brama: niski jęk i łomot", lambda l: l.room(lay(1.9, l, (hinge(l, 1.25, 32, 95, [(260, 90, 1), (620, 130, .8), (1350, 250, .4), (2300, 500, .15)]), 0, .7), (shut(l, 72), 1.32, 1), (shut(l, 88), 1.45, .4)), .5, .15, 120, 2000)[:l.n(2.3)]),
     C=("Bez skrzypienia, sam stuk drewna", lambda l: l.room(lay(.6, l, (pat(l, 420, .014), 0, .35), (shut(l, 145), .13, 1)), .25, .1, 200, 3000)[:l.n(.8)]))


# ---------- Krokodyl ----------
def throat(l, secs, pitch, shapes, rough, air, points, drive=2.5):
    voice = cords(l, pitch, .05, rough, .16) + cords(l, pitch * .5, .07, .3, .1) * .5
    beat = np.convolve(np.abs(voice), np.hanning(400) / 200, "same")
    x = mouth(level(voice) + l.noise(secs, 200, 6000, -.6) * air * (.2 + level(beat)), shapes, .012)
    return np.tanh(level(x) * l.curve(secs, points) * drive)


def snap(l):
    return level(l.noise(.25, 400, 5000, -.3) * l.env(.25, .0006, .012) * 1.5 + l.modes(.25, [180, 420, 910], [.05, .03, .018], [1, .7, .4]) * .5)


# Górne pasma są mocne, bo głośnik telefonu nie gra poniżej jakichś 300 Hz.
def lift(l, x):
    return level(level(x) * .45 + level(l.shape(x, 420, 7000, 1.5)))


DEEP = [(0, [(150, 120, .6), (420, 180, 1), (950, 450, .6)]), (.5, [(220, 150, .6), (600, 240, 1.2), (1350, 650, .9)]), (1, [(150, 120, .6), (400, 180, 1), (900, 450, .5)])]
item("crocodile", "Krokodyl", "Gdy krokodyl zauważy gracza na bagnach.",
     A=("Niski pomruk i kłapnięcie szczęk", lambda l: l.room(lay(1.75, l, (lift(l, throat(l, 1.3, l.curve(1.3, [(0, 34), (.5, 52), (1, 36)]) * (1 + .04 * l.drift(1.3, .04, -1, 1)), DEEP, .5, .3, [(0, 0), (.25, .7), (.7, 1), (1, 0)])), 0, .85), (snap(l), 1.36, 1)), .5, .1, 100, 2500)[:l.n(2)]),
     B=("Syk przez otwartą paszczę", lambda l: l.room(lay(1.6, l, (level(mouth(l.noise(1.4, 300, 8000, -.3) * l.curve(1.4, [(0, 0), (.2, .8), (.6, 1), (1, 0)]) * l.drift(1.4, .03, .6, 1), [(0, [(500, 300, 1), (1500, 500, .7), (3800, 1500, .5)]), (1, [(700, 350, 1), (1900, 600, .7), (4300, 1500, .4)])])), 0, .8), (lift(l, throat(l, 1.3, l.curve(1.3, [(0, 40), (1, 34)]), DEEP, .6, .2, SWELL)), .05, .5)), .4, .1, 150, 4000)[:l.n(1.9)]),
     C=("Długi ryk, w którym drży woda", lambda l: l.room(lift(l, throat(l, 2.2, l.curve(2.2, [(0, 28), (.35, 47), (.7, 42), (1, 27)]) * (1 + .06 * np.sin(TAU * 11 * np.arange(l.n(2.2)) / SR)), DEEP, .35, .2, [(0, 0), (.3, 1), (.7, .8), (1, 0)], 3)) + slosh(l, 2.2, 300, 900, 60) * .12, .8, .15, 80, 1800)[:l.n(2.8)]))


# ---------- Zombi ----------
def moan(l, secs, lo, hi, shapes, rough, air):
    pitch = l.curve(secs, [(0, lo), (.35, hi), (.75, hi * .92), (1, lo * .85)]) * (1 + .05 * l.drift(secs, .08, -1, 1))
    return throat(l, secs, pitch, shapes, rough, air, [(0, 0), (.2, .8), (.55, 1), (1, 0)], 1.8)


U, O, A_ = [(330, 110, 1), (760, 150, .45), (2250, 350, .1)], [(480, 130, 1), (900, 160, .6), (2400, 350, .15)], [(720, 160, 1), (1150, 190, .7), (2500, 350, .25)]
item("zombie", "Zombi", "Umarli w ruinach, gdy zauważą gracza.",
     A=("Powolny jęk", lambda l: l.room(moan(l, 1.7, 72, 98, [(0, U), (.5, O), (1, U)], .35, .35), 1.2, .28, 150, 2500)[:l.n(2.4)]),
     B=("Charkot z gardła", lambda l: l.room(throat(l, 1.3, l.curve(1.3, [(0, 38), (.4, 58), (1, 30)]) * (1 + .15 * l.drift(1.3, .05, -1, 1)), [(0, O), (.5, A_), (1, O)], .8, .8, [(0, 0), (.15, 1), (.6, .8), (1, 0)], 2.2), 1.2, .28, 150, 2500)[:l.n(2)]),
     C=("Wściekły krzyk przy ataku", lambda l: l.room(moan(l, 1.15, 105, 178, [(0, O), (.3, A_), (.8, A_), (1, O)], .6, .6), 1.2, .28, 150, 2800)[:l.n(1.9)]))


# ---------- Okrzyk kanibali ----------
def crowd(l, voices, secs, spread, low, high, tune, vowels, rough):
    out = np.zeros(l.n(secs + spread + .1))
    for k in range(voices):
        long, base, size = secs * l.r.uniform(.85, 1), l.r.uniform(low, high), l.r.uniform(.9, 1.14)
        pitch = base * l.curve(long, tune) * (1 + .035 * l.drift(long, .05, -1, 1))
        voice = level(cords(l, pitch, .025, l.r.uniform(*rough), .1)) + l.noise(long, 900, 8000) * .35
        x = level(mouth(voice, [(t, [(f * size, w, g) for f, w, g in v]) for t, v in vowels], .015))
        put(out, np.tanh(x * 2.2) * l.curve(long, [(0, 0), (.08, .95), (.7, .85), (1, 0)]), l.r.uniform(0, spread) if k else 0, l.r.uniform(.55, 1))
    return level(out)


def field(l, x, secs):
    y = l.room(x, 1.1, .2, 250, 3000)
    put(y, l.shape(x, 250, 1800), .19, .16)
    return y[:l.n(secs)]


HEY = [(500, 130, 1), (1750, 200, .7), (2550, 320, .5)]
RISE, DROP = [(0, .72), (.14, 1.18), (.5, 1.3), (.8, 1.12), (1, .7)], [(0, 1), (.2, 1.2), (1, .65)]
WAIL = [(0, .8), (.1, 1.3), (.2, .95), (.3, 1.35), (.4, .95), (.5, 1.38), (.6, .95), (.7, 1.3), (.8, .95), (1, .75)]
item("warcry", "Okrzyk kanibali", "Gdy napastnicy wysiadają na brzeg.",
     A=("Wspólny ryk całej bandy", lambda l: field(l, crowd(l, 12, 2.0, .25, 120, 215, RISE, [(0, O), (.16, A_), (.75, A_), (1, O)], (.3, .7)), 2.9)),
     B=("Trzy krótkie „hu! hu! ha!”", lambda l: field(l, lay(2.0, l, (crowd(l, 9, .28, .03, 110, 170, DROP, [(0, U), (1, U)], (.2, .5)), 0, .8), (crowd(l, 9, .28, .03, 112, 172, DROP, [(0, U), (1, U)], (.2, .5)), .5, .85), (crowd(l, 11, .65, .04, 135, 220, DROP, [(0, A_), (.7, A_), (1, O)], (.3, .6)), 1.0, 1)), 2.5)),
     C=("Wysokie, falujące zawodzenie", lambda l: field(l, lay(2.3, l, (crowd(l, 6, 2.0, .2, 210, 300, WAIL, [(0, O), (.2, HEY), (.6, A_), (1, O)], (.1, .3)), 0, 1), (crowd(l, 4, 1.7, .2, 110, 150, RISE, [(0, O), (.3, A_), (1, O)], (.4, .7)), .15, .6)), 3)))

if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    listed = []
    for name, title, note, versions in batch:
        for letter, (text, make) in versions.items():
            x = finish(make(Lab(zlib.crc32(f"{name}-{letter}".encode()))), .85, False)[0]
            with wave.open(str(folder / f"{name}-{letter.lower()}.wav"), "wb") as f:
                f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x * 32767).astype("<i2").tobytes())
        listed.append(dict(name=name, title=title, note=note, versions={k: v[0] for k, v in versions.items()}))
    (folder / "lista.json").write_text(json.dumps(listed, ensure_ascii=False, indent=1))
