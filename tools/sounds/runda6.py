"""Otoczenie dżungli z obliczeń: szum wiatru w liściach, ciche cykady i pojedyncze głosy ptaków. Uruchom: python3 tools/sounds/runda6.py <folder>. Wymaga numpy i ffmpeg."""
from pathlib import Path

_five = (Path(__file__).parent / "runda5.py").read_text()
exec(_five[:_five.index("\n# ---------- Podniesienie rzeczy")])


def leaves(l):
    """Miękki szum całej korony, a na nim drobny szelest pojedynczych liści. Podmuchy dokłada też sama gra."""
    secs = 15
    slow, fast = l.drift(secs, 2.6, .25, 1), l.drift(secs, .5, .55, 1)
    out = l.noise(secs, 350, 2600, -.7) * slow * fast + l.noise(secs, 1800, 6500, -.4) * slow ** 2 * fast * .35
    for _ in range(900):
        at, long = l.r.random() * secs, l.r.uniform(.03, .11)
        put(out, l.noise(long, 1400, 6000) * l.env(long, long * .25, long * .25), at, slow[int(at * SR)] ** 1.5 * l.r.uniform(.05, .4), True)
    return level(out)


def cicadas(l):
    """Trzy owady w różnej odległości. Każdy narasta i cichnie po swojemu, więc nic nie brzęczy bez przerwy."""
    secs = 16
    t, out = np.arange(l.n(secs)) / SR, l.noise(secs, 4200, 7800) * .05
    for f, beat, wide, g in [(5150, 43, 260, 1), (5900, 57, 340, .7), (4500, 31, 200, .55)]:
        pulse = (.5 + .5 * np.sin(TAU * beat * t)) ** 2.5
        out += l.noise(secs, f - wide, f + wide, steep=4) * pulse * l.drift(secs, 3.1, 0, 1) ** 1.6 * g
    return level(out)


def whistle(l, notes, hush=.02):
    """Gwizd z nut (początek, długość, [(czas, Hz)...], głośność), z lekkim oddechem i odległym pogłosem."""
    end = max(at + long for at, long, _, _ in notes)
    out = np.zeros(l.n(end + .05))
    for at, long, path, g in notes:
        f = l.curve(long, path) * (1 + .004 * np.sin(TAU * 27 * np.arange(l.n(long)) / SR))
        up = l.curve(long, [(0, 0), (.18, 1), (.7, .8), (1, 0)])
        tone = l.sweep(f, up) + l.sweep(f * 2, up) * .07
        put(out, tone + l.noise(long, 1500, 6000) * up * hush, at, g)
    return level(l.room(out, .9, .32, 500, 4500))


flat = lambda f, to=None: [(0, f), (1, to or f)]
birds = [
    lambda l: whistle(l, [(0, .34, [(0, 1750), (.3, 1980), (1, 1900)], .8), (.46, .5, [(0, 1560), (.5, 1500), (1, 1420)], 1)]),
    lambda l: whistle(l, [(k * .3, .2, [(0, 1900 + k * 130), (.6, 2300 + k * 160), (1, 2650 + k * 170)], .6 + k * .2) for k in range(3)]),
    lambda l: whistle(l, [(0, .95, [(0, 2650), (.25, 2500), (1, 1250)], 1)], .03),
    lambda l: whistle(l, [(0, .22, flat(560, 610), .7), (.36, .55, [(0, 640), (.3, 600), (1, 520)], 1), (1.12, .5, [(0, 610), (1, 515)], .7)], .05),
    lambda l: whistle(l, [(k * .085, .06, flat(3050 - k * 45, 2750 - k * 45), np.sin((k + 1) / 12 * np.pi) + .15) for k in range(11)]),
    lambda l: whistle(l, [(0, .16, flat(2200), .6), (.22, .16, flat(2200), .7), (.44, .6, [(0, 1700), (.5, 2050), (1, 1950)], 1)]),
]

if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    made = {"liscie": leaves(Lab(61)), "cykady": cicadas(Lab(62))}
    # Każdy ptak zaczyna się co dwie i pół sekundy, żeby łatwo go wyciąć.
    row = np.zeros(int(2.5 * SR) * len(birds))
    for k, bird in enumerate(birds):
        put(row, bird(Lab(70 + k)), k * 2.5, .8)
    made["glosy"] = row
    for name, x in made.items():
        with wave.open(str(folder / f"{name}.wav"), "wb") as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x / np.abs(x).max() * .8 * 32767).astype("<i2").tobytes())
