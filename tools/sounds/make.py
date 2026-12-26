"""Robi dźwięki gry od zera: z szumu i drgań, bez żadnych nagrań. Uruchom: python3 tools/sounds/make.py <folder> [nazwa...]. Wymaga numpy i ffmpeg."""
import json, subprocess, sys, wave, zlib
from pathlib import Path
import numpy as np

SR = 44100
sounds = {}


def sound(name, group, title, note="", loop=False, peak=0.8):
    def keep(make):
        sounds[name] = dict(make=make, group=group, title=title, note=note, loop=loop, peak=peak)
        return make
    return keep


class Lab:
    def __init__(self, seed):
        self.r = np.random.default_rng(seed)

    def n(self, secs): return int(secs * SR)

    def shape(self, x, lo, hi, steep=2.0):
        """Zostawia pasmo od lo do hi, z łagodnymi zboczami. Działa w kółko, więc pętla z szumu nie ma szwu."""
        f = np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 1e-3)
        return np.fft.irfft(np.fft.rfft(x) / np.sqrt((1 + (lo / f) ** (2 * steep)) * (1 + (f / hi) ** (2 * steep))), len(x))

    def noise(self, secs, lo, hi, tilt=0.0, steep=2.0):
        """Szum w paśmie. tilt -1 to szum różowy, -2 brązowy."""
        x = self.r.standard_normal(self.n(secs))
        if tilt:
            f = np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 20)
            x = np.fft.irfft(np.fft.rfft(x) * (f / 500) ** (tilt / 2), len(x))
        x = self.shape(x, lo, hi, steep)
        return x / (x.std() + 1e-9) * 0.25

    def env(self, secs, attack, decay, power=1.0):
        t = np.arange(self.n(secs)) / SR
        return np.minimum(t / max(attack, 1e-4), 1) ** power * np.exp(-np.maximum(t - attack, 0) / decay)

    def modes(self, secs, freqs, decays, amps, bend=0.0):
        """Uderzona bryła: suma gasnących tonów."""
        t = np.arange(self.n(secs)) / SR
        out = np.zeros(len(t))
        for f, d, a in zip(freqs, decays, amps):
            out += a * np.sin(2 * np.pi * f * (t + bend * d * (1 - np.exp(-t / d))) + self.r.random() * 0.6) * np.exp(-t / d)
        return out * np.minimum(t / 0.0008, 1)

    def sweep(self, freqs, amps=None):
        """Ton o zmiennej wysokości."""
        x = np.sin(2 * np.pi * np.cumsum(freqs) / SR)
        return x if amps is None else x * amps

    def curve(self, secs, points):
        """Krzywa przez punkty (czas od 0 do 1, wartość)."""
        n = self.n(secs)
        xs, ys = zip(*points)
        x = np.linspace(0, 1, n)
        i = np.clip(np.searchsorted(xs, x, side="right") - 1, 0, len(xs) - 2)
        a, b = np.array(xs)[i], np.array(xs)[i + 1]
        u = np.clip((x - a) / (b - a), 0, 1)
        u = u * u * (3 - 2 * u)
        return np.array(ys, float)[i] * (1 - u) + np.array(ys, float)[i + 1] * u

    def drift(self, secs, step, low, high):
        """Powolne, losowe falowanie, które kończy się tam, gdzie zaczęło."""
        k = max(3, int(secs / step))
        ys = self.r.uniform(low, high, k)
        return self.curve(secs, [(i / k, ys[i % k]) for i in range(k + 1)])

    def room(self, x, secs, wet, lo=150, hi=5000, wrap=False):
        """Pogłos."""
        t = np.arange(self.n(secs)) / SR
        tail = self.shape(self.r.standard_normal(len(t)), lo, hi) * np.exp(-6.9 * t / secs)
        tail /= np.sqrt((tail ** 2).sum())
        size = len(x) if wrap else len(x) + len(tail)
        y = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(tail, size), size)
        dry = np.pad(x, (0, size - len(x)))
        return dry + wet * y


def put(out, x, at, gain=1.0, wrap=False):
    i = int(at * SR)
    if wrap:
        np.add.at(out, (i + np.arange(len(x))) % len(out), x * gain)
    else:
        x = x[:max(0, len(out) - i)]
        out[i:i + len(x)] += x * gain


def stereo(make):
    return np.stack([make(0), make(1)])


# ---------- Morze i pogoda ----------
@sound("fale", "Morze i pogoda", "Spokojne fale na plaży", "Pętla w tle przy brzegu.", loop=True, peak=0.6)
def _(l):
    secs = 24
    swells = [(0.5, 5.2, 0.9), (6.4, 5.6, 1.0), (12.6, 4.8, 0.75), (18.2, 5.6, 0.95)]
    def side(s):
        out = l.noise(secs, 60, 700, -1.5) * 0.28
        for at, long, big in swells:
            # Fala narasta nisko, łamie się i z sykiem wraca po piasku.
            rise = l.noise(long, 80, 900, -1) * l.curve(long, [(0, 0), (0.42, 1), (0.6, 0.45), (1, 0)])
            crash = l.noise(long, 350, 4200, -0.6) * l.curve(long, [(0, 0), (0.34, 0.12), (0.45, 1), (0.62, 0.4), (1, 0)])
            hiss = l.noise(long, 2500, 9000) * l.curve(long, [(0, 0), (0.45, 0.1), (0.62, 0.55), (1, 0)]) * l.drift(long, 0.05, 0.5, 1)
            put(out, rise * 1.3 + crash * 0.95 + hiss * 0.4, at + s * 0.12, big, True)
        return out
    return stereo(side)


@sound("sztorm", "Morze i pogoda", "Sztorm na morzu", "Wiatr, ciężkie fale i ulewa.", loop=True, peak=0.75)
def _(l):
    secs = 20
    gust = l.drift(secs, 1.8, 0.35, 1)
    howl = l.drift(secs, 1.2, 300, 620)
    tone = sum(np.sin(2 * np.pi * np.round(np.cumsum(howl * k)[-1] / SR) * np.cumsum(howl) / np.cumsum(howl)[-1]) * g for k, g in [(1, 1), (1.5, 0.4)])
    def side(s):
        out = l.noise(secs, 50, 450, -1.5) * (0.5 + gust) + l.noise(secs, 300, 1600, -1) * gust ** 2 * 0.9 + l.noise(secs, 1800, 8000) * 0.28
        out += tone * l.noise(secs, 1, 12) * 0.35 * gust ** 2
        for at in (1, 5.5, 9.5, 14.8):
            put(out, l.noise(4.5, 60, 2500, -1.2) * l.curve(4.5, [(0, 0), (0.25, 1), (0.45, 0.5), (1, 0)]), at + s * 0.2, 1.5, True)
        return out
    return stereo(side)


@sound("wiatr", "Morze i pogoda", "Wiatr w palmach", "Szelest liści narasta z podmuchem.", loop=True, peak=0.5)
def _(l):
    secs = 20
    gust = l.drift(secs, 2.2, 0.1, 1)
    def side(s):
        rustle = np.zeros(l.n(secs))
        for _ in range(700):
            at = l.r.random() * secs
            put(rustle, l.noise(0.09, 2200, 7500) * l.env(0.09, 0.015, 0.02), at, gust[int(at * SR)] ** 2 * l.r.uniform(0.3, 1), True)
        return l.noise(secs, 140, 620, -1) * (0.12 + 0.35 * gust) + l.noise(secs, 1500, 6000) * (0.05 + gust ** 2 * 0.4) + rustle
    return stereo(side)


@sound("deszcz", "Morze i pogoda", "Deszcz w dżungli", "Krople na liściach.", loop=True, peak=0.55)
def _(l):
    secs = 16
    def side(s):
        out = l.noise(secs, 900, 9000, -0.5) * 0.22 + l.noise(secs, 200, 900, -1) * 0.06
        for _ in range(900):
            f = l.r.uniform(700, 3400)
            put(out, l.modes(0.05, [f, f * 1.7], [0.007, 0.004], [1, 0.4]) + l.noise(0.05, 800, 5000) * l.env(0.05, 0.001, 0.008), l.r.random() * secs, l.r.random() ** 3 * 1.3, True)
        return out
    return stereo(side)


@sound("grzmot", "Morze i pogoda", "Grzmot", "Trzask i długie dudnienie.", peak=0.9)
def _(l):
    secs = 7
    def side(s):
        out = np.zeros(l.n(secs))
        for at, g in [(0, 1), (0.07, 0.7), (0.19, 0.9), (0.33, 0.5)]:
            put(out, l.noise(0.5, 200, 6500, -1) * l.env(0.5, 0.002, 0.07), at, g * 2)
        for at, g, d in [(0.1, 1, 0.9), (0.9, 0.8, 1.1), (1.9, 0.55, 1.2), (3.0, 0.4, 1.1)]:
            put(out, l.noise(4, 28, 190, -1.2) * l.env(4, 0.12, d), at + s * 0.04, g * 2.4)
        return l.room(out, 3.2, 0.5, 40, 900)[:l.n(secs)] * l.curve(secs, [(0, 1), (0.75, 1), (1, 0)])
    return stereo(side)


# ---------- Miejsca ----------
@sound("noc", "Miejsca", "Noc w dżungli", "Świerszcze i żaby.", loop=True, peak=0.45)
def _(l):
    secs = 18
    def side(s):
        out = l.noise(secs, 200, 900, -1) * 0.018 + l.noise(secs, 4000, 9000) * 0.02
        for f, beat, pulses, g in [(4350, 0.72, 3, 0.1), (4820, 0.9, 4, 0.07), (3900, 1.2, 5, 0.06)]:
            for k in range(int(secs / beat)):
                for p in range(pulses):
                    long = 0.026
                    chirp = np.sin(2 * np.pi * f * np.arange(l.n(long)) / SR) * np.sin(np.linspace(0, np.pi, l.n(long))) ** 1.5
                    put(out, chirp, k * beat + p * 0.042 + l.r.uniform(0, 0.012), g * (0.5 + 0.5 * (int(f) % 2 == s)) * l.r.uniform(0.7, 1), True)
        for at, f in [(2.0, 520), (2.6, 520), (7.4, 430), (11.0, 530), (11.5, 530), (12.1, 525), (15.6, 435)]:
            long = 0.24
            t = np.arange(l.n(long)) / SR
            croak = l.shape(np.sign(np.sin(2 * np.pi * 62 * t)) * np.abs(np.sin(2 * np.pi * 62 * t)) ** 6, f * 0.7, f * 2.6)
            put(out, croak / np.abs(croak).max() * np.sin(np.linspace(0, np.pi, len(t))), at, 0.13 * (0.5 + 0.5 * (int(f) % 2 == s)), True)
        return l.room(out, 0.9, 0.25, 300, 6000, wrap=True)
    return stereo(side)


@sound("jaskinia", "Miejsca", "Jaskinia", "Kapanie z echem i głuchy szum.", loop=True, peak=0.55)
def _(l):
    secs = 20
    drops = [(l.r.random() * secs, l.r.uniform(650, 1700), l.r.uniform(0.25, 1)) for _ in range(17)]
    def side(s):
        out = np.zeros(l.n(secs))
        for at, f, g in drops:
            long = 0.12
            put(out, l.sweep(l.curve(long, [(0, f), (1, f * 1.75)]), l.env(long, 0.002, 0.022)) + l.noise(long, 2000, 7000) * l.env(long, 0.001, 0.003), at + s * 0.0006, g * l.r.uniform(0.7, 1), True)
        return l.room(out, 3.4, 0.8, 300, 4500, wrap=True) + l.noise(secs, 60, 260, -1) * 0.1 * l.drift(secs, 3, 0.6, 1)
    return stereo(side)


@sound("ognisko", "Miejsca", "Ognisko", "Trzask drewna i szum płomieni.", loop=True, peak=0.6)
def _(l):
    secs = 16
    def side(s):
        out = l.noise(secs, 70, 420, -1) * l.drift(secs, 0.22, 0.25, 0.8) * 0.2 + l.noise(secs, 700, 3500) * l.drift(secs, 0.15, 0.03, 0.16)
        for _ in range(230):
            g = l.r.random() ** 4
            f = l.r.uniform(900, 4500)
            put(out, l.noise(0.04, f * 0.6, f * 2) * l.env(0.04, 0.0004, l.r.uniform(0.0015, 0.006)), l.r.random() * secs, 0.35 + g * 3, True)
        for _ in range(9):
            put(out, l.modes(0.12, [260, 610, 1130], [0.02, 0.012, 0.007], [1, 0.7, 0.5]) + l.noise(0.12, 500, 5000) * l.env(0.12, 0.0005, 0.01) * 2, l.r.random() * secs, l.r.uniform(0.25, 0.7), True)
        return out
    return stereo(side)


@sound("podwoda", "Miejsca", "Pod wodą", "Głuchy szum i bąble oddechu.", loop=True, peak=0.6)
def _(l):
    secs = 16
    streams = [(1.2, 1), (5.4, 0.85), (9.6, 1), (13.4, 0.8)]
    def side(s):
        out = l.noise(secs, 35, 260, -1.2) * (0.6 + 0.4 * l.drift(secs, 2, 0, 1)) * 0.38
        for start, g in streams:
            for _ in range(26):
                at = start + l.r.random() ** 0.8 * 1.5
                f = l.r.uniform(230, 850)
                long = l.r.uniform(0.05, 0.12)
                put(out, l.sweep(l.curve(long, [(0, f), (1, f * l.r.uniform(1.3, 2))]), np.sin(np.linspace(0, np.pi, l.n(long))) ** 2), at, g * l.r.uniform(0.05, 0.3), True)
        return l.shape(l.room(out, 0.8, 0.3, 80, 900, wrap=True), 30, 1300)
    return stereo(side)


# ---------- Kroki ----------
def walk(l, step, beat=0.52, count=6):
    out = np.zeros(l.n(beat * count + 0.5))
    for k in range(count):
        put(out, step(k), 0.05 + k * beat + l.r.uniform(-0.012, 0.012), l.r.uniform(0.82, 1) * (1 if k % 2 else 0.9))
    return out


def grains(l, secs, count, lo, hi, curve, size=0.012):
    """Ziarnisty chrzęst: wiele drobnych trzasków, gęstszych tam, gdzie krzywa jest wyżej."""
    out = np.zeros(l.n(secs))
    level = l.curve(secs, curve)
    for _ in range(count):
        at = l.r.random() * (secs - size)
        put(out, l.noise(size, lo, hi) * l.env(size, 0.0006, size / 5), at, level[int(at * SR)] * l.r.uniform(0.3, 1))
    return out


@sound("krok-piasek", "Kroki", "Piasek", "Sześć kroków, każdy trochę inny.")
def _(l):
    c = [(0, 0), (0.16, 1), (0.4, 0.35), (0.6, 0.65), (1, 0)]
    return walk(l, lambda k: l.noise(0.3, 350, 2600, -0.6) * l.curve(0.3, c) * 1.1 + grains(l, 0.3, 90, 1500, 6500, c) * 0.7 + l.noise(0.3, 60, 170) * l.env(0.3, 0.012, 0.035) * 1.1)


@sound("krok-trawa", "Kroki", "Trawa i liście", "")
def _(l):
    c = [(0, 0), (0.15, 0.9), (0.38, 0.25), (0.62, 1), (1, 0)]
    return walk(l, lambda k: grains(l, 0.34, 150, 2200, 9000, c, 0.02) * 1.0 + l.noise(0.34, 1800, 7000) * l.curve(0.34, c) * 0.35 + l.noise(0.34, 60, 200) * l.env(0.34, 0.01, 0.03) * 0.8)


@sound("krok-kamien", "Kroki", "Kamień", "Pogłos jak w ruinach.")
def _(l):
    def step(k):
        heel = l.modes(0.2, [310, 780, 1650, 2900], [0.014, 0.009, 0.006, 0.004], [0.8, 0.7, 0.5, 0.35]) * 0.35 + l.noise(0.2, 300, 5000) * l.env(0.2, 0.0008, 0.008) * 1.4
        out = np.zeros(l.n(0.3)); put(out, heel, 0); put(out, heel, 0.085, 0.4); put(out, grains(l, 0.12, 18, 2500, 8000, [(0, 1), (1, 0)]), 0.09, 0.4)
        return out
    return l.room(walk(l, step), 0.8, 0.22, 250, 5000)


@sound("krok-drewno", "Kroki", "Pomost i podłoga", "Głuche deski.")
def _(l):
    def step(k):
        f = l.r.uniform(92, 118)
        out = l.modes(0.35, [f, f * 2.3, f * 3.9, f * 6.1], [0.06, 0.035, 0.02, 0.012], [1, 0.6, 0.35, 0.2]) * 0.5 + l.noise(0.35, 250, 2200) * l.env(0.35, 0.001, 0.014) * 0.9
        if k in (2, 5):
            put(out, creak(l, 0.22, 330, 470) * 0.10, 0.09)
        return out
    return walk(l, step)


def creak(l, secs, low, high):
    """Skrzypnięcie: nierówne szarpnięcia pobudzają drewno."""
    out = np.zeros(l.n(secs) + l.n(0.08))
    at, pace = 0.0, l.curve(1, [(0, 0.022), (0.3, 0.010), (0.7, 0.008), (1, 0.02)])
    while at < secs:
        u = at / secs
        f = low + (high - low) * np.sin(u * np.pi)
        put(out, l.modes(0.07, [f, f * 2.02, f * 3.1, f * 4.7], [0.012, 0.009, 0.006, 0.004], [1, 0.8, 0.6, 0.35]), at, np.sin(np.pi * min(1, u * 0.9 + 0.05)) * l.r.uniform(0.6, 1))
        at += pace[min(len(pace) - 1, int(u * len(pace)))] * l.r.uniform(0.75, 1.25)
    return out


def splash(l, secs, big):
    out = l.noise(secs, 350, 5500, -0.5) * l.env(secs, 0.012, 0.06 * big) + l.noise(secs, 90, 420) * l.env(secs, 0.01, 0.07 * big) * 0.9
    for _ in range(int(26 * big)):
        f = l.r.uniform(420, 2100) / big ** 0.4
        at = l.r.random() ** 1.3 * secs * 0.75
        long = l.r.uniform(0.02, 0.06)
        put(out, l.sweep(l.curve(long, [(0, f), (1, f * 1.7)]), np.sin(np.linspace(0, np.pi, l.n(long)))), at, 0.32 * l.r.random() * (1 - at / secs))
    return out


@sound("krok-woda", "Kroki", "Płytka woda", "")
def _(l):
    return walk(l, lambda k: splash(l, 0.45, 1.0), 0.6)


# ---------- Praca ----------
def chop(l):
    f = l.r.uniform(165, 190)
    return l.modes(0.4, [f, f * 2.1, f * 3.7, f * 5.6], [0.05, 0.032, 0.018, 0.01], [1, 0.75, 0.55, 0.3]) * 0.6 + l.noise(0.4, 500, 5500) * l.env(0.4, 0.0006, 0.012) * 2.2 + grains(l, 0.4, 24, 1500, 6000, [(0, 0.8), (0.4, 0.2), (1, 0)]) * 0.7


@sound("siekiera", "Praca", "Siekiera w pień", "Cztery uderzenia.", peak=0.9)
def _(l):
    out = np.zeros(l.n(3.2))
    for k in range(4): put(out, chop(l), 0.05 + k * 0.75, l.r.uniform(0.85, 1))
    return l.room(out, 0.5, 0.15, 200, 3500)


@sound("drzewo", "Praca", "Ścięte drzewo pada", "Trzask, świst liści i upadek.", peak=0.9)
def _(l):
    out = np.zeros(l.n(4))
    for at, g in [(0.05, 0.7), (0.32, 0.5), (0.5, 0.9), (0.68, 1), (0.76, 0.8)]:
        put(out, l.noise(0.25, 400, 5000, -0.5) * l.env(0.25, 0.0008, 0.02) * 2 + l.modes(0.25, [240, 560, 990], [0.04, 0.02, 0.012], [1, 0.7, 0.4]) * 0.4, at, g)
    put(out, creak(l, 0.9, 150, 260), 0.1, 0.45)
    put(out, l.noise(1.5, 900, 6500) * l.curve(1.5, [(0, 0), (0.8, 1), (1, 0)]), 0.75, 0.8)
    put(out, l.noise(1.2, 38, 210, -1) * l.env(1.2, 0.005, 0.17), 2.15, 4.2)
    put(out, l.modes(0.6, [74, 131, 236], [0.13, 0.08, 0.04], [1, 0.7, 0.5]), 2.15, 0.8)
    put(out, grains(l, 1.3, 260, 1200, 8000, [(0, 1), (0.25, 0.5), (1, 0)], 0.02), 2.17, 1.4)
    return l.room(out, 0.9, 0.2, 80, 2500)


def strike(l):
    f = l.r.uniform(1450, 1700)
    return l.modes(0.5, [f, f * 1.63, f * 2.41, f * 3.3], [0.07, 0.05, 0.032, 0.02], [0.5, 0.45, 0.4, 0.2]) * 0.4 + l.noise(0.5, 700, 7500) * l.env(0.5, 0.0004, 0.009) * 2.4 + l.noise(0.5, 90, 380) * l.env(0.5, 0.001, 0.03) * 1.3 + grains(l, 0.5, 16, 2000, 7000, [(0, 0), (0.2, 0.8), (1, 0)]) * 0.8


@sound("kilof", "Praca", "Kilof o skałę", "Cztery uderzenia.", peak=0.9)
def _(l):
    out = np.zeros(l.n(3.3))
    for k in range(4): put(out, strike(l), 0.05 + k * 0.78, l.r.uniform(0.85, 1))
    return l.room(out, 0.6, 0.16, 300, 6000)


@sound("glaz", "Praca", "Głaz pęka", "Trzask i sypiące się odłamki.", peak=0.92)
def _(l):
    out = np.zeros(l.n(2))
    put(out, strike(l), 0.03, 0.8)
    put(out, l.noise(0.7, 45, 900, -1) * l.env(0.7, 0.001, 0.09), 0.05, 3.6)
    for _ in range(30):
        at = 0.12 + l.r.random() ** 1.6 * 1.3
        f = l.r.uniform(420, 1900)
        put(out, l.modes(0.09, [f, f * 1.7, f * 2.6], [0.011, 0.008, 0.005], [1, 0.7, 0.4]) * 0.4 + l.noise(0.09, 500, 5000) * l.env(0.09, 0.0005, 0.006), at, l.r.uniform(0.3, 1) * (1.6 - at))
    return l.room(out, 0.7, 0.18, 150, 4000)


@sound("skrzynia", "Praca", "Otwarcie skrzyni", "Skrzypienie wieka i stuknięcie.", peak=0.7)
def _(l):
    out = np.zeros(l.n(1.5))
    put(out, l.modes(0.15, [900, 2300, 3800], [0.012, 0.01, 0.006], [1, 0.7, 0.5]), 0.03, 0.25)
    put(out, creak(l, 0.75, 300, 520), 0.15, 0.4)
    put(out, l.modes(0.35, [128, 290, 520], [0.06, 0.035, 0.018], [1, 0.7, 0.4]) + l.noise(0.35, 200, 2200) * l.env(0.35, 0.001, 0.015), 1.0, 0.8)
    return l.room(out, 0.4, 0.12, 200, 3000)


# ---------- Walka ----------
def whoosh(l, secs, low, high):
    n = l.n(secs)
    out = np.zeros(n)
    for i in range(9):
        # Pasmo wędruje w górę i w dół, jak przy zamachu.
        c = i / 8
        f = low * (high / low) ** c
        out += l.noise(secs, f * 0.8, f * 1.25) * np.exp(-((np.sin(np.linspace(0, np.pi, n)) - c) / 0.17) ** 2)
    return out * np.sin(np.linspace(0, np.pi, n)) ** 1.5


@sound("zamach", "Walka", "Zamach bronią", "Lekki i ciężki.")
def _(l):
    out = np.zeros(l.n(1.4))
    put(out, whoosh(l, 0.26, 500, 2600), 0.05, 0.8)
    put(out, whoosh(l, 0.42, 220, 1300), 0.75, 1.2)
    return out


def thud(l, deep=1.0):
    return l.noise(0.35, 55 * deep, 240 * deep) * l.env(0.35, 0.002, 0.045) * 3.2 + l.sweep(l.curve(0.35, [(0, 150 * deep), (0.4, 62 * deep), (1, 50 * deep)]), l.env(0.35, 0.002, 0.05)) * 0.8 + l.noise(0.35, 500, 2600) * l.env(0.35, 0.0008, 0.011) * 1.4


@sound("piesc", "Walka", "Cios pięścią", "Trzy ciosy.", peak=0.9)
def _(l):
    out = np.zeros(l.n(1.9))
    for k, d in enumerate([1, 1.12, 0.9]): put(out, thud(l, d), 0.04 + k * 0.6)
    return out


@sound("ostrze", "Walka", "Trafienie ostrzem", "Zamach i cięcie.", peak=0.9)
def _(l):
    out = np.zeros(l.n(1.0))
    put(out, whoosh(l, 0.24, 500, 2600), 0.02, 0.6)
    put(out, thud(l, 1.1), 0.2, 0.7)
    put(out, l.noise(0.22, 1100, 5200) * l.curve(0.22, [(0, 0), (0.08, 1), (0.4, 0.4), (1, 0)]), 0.2, 1.3)
    put(out, grains(l, 0.2, 40, 700, 3200, [(0, 0.4), (0.3, 1), (1, 0)], 0.016), 0.22, 1.0)
    return out


@sound("tarcza", "Walka", "Blok drewnianą tarczą", "", peak=0.9)
def _(l):
    out = np.zeros(l.n(0.9))
    put(out, l.modes(0.6, [118, 263, 455, 790, 1240], [0.09, 0.06, 0.04, 0.022, 0.014], [1, 0.8, 0.6, 0.4, 0.3]) * 0.7 + l.noise(0.6, 400, 4500) * l.env(0.6, 0.0006, 0.013) * 1.8, 0.03)
    return l.room(out, 0.35, 0.14, 150, 2500)


@sound("luk", "Walka", "Strzał z łuku", "Naciąganie, cięciwa, trafienie w drewno.", peak=0.85)
def _(l):
    out = np.zeros(l.n(2.1))
    put(out, creak(l, 0.55, 210, 300), 0.03, 0.14)
    put(out, l.modes(0.4, [148, 297, 447, 610], [0.09, 0.055, 0.035, 0.02], [1, 0.6, 0.4, 0.25], bend=0.12) * 0.7 + l.noise(0.4, 900, 5000) * l.env(0.4, 0.0008, 0.012) * 1.4, 0.85, 0.8)
    put(out, whoosh(l, 0.3, 1200, 4500), 0.87, 0.5)
    put(out, l.modes(0.4, [210, 480, 860], [0.05, 0.03, 0.016], [1, 0.7, 0.4]) * 0.6 + l.noise(0.4, 500, 4000) * l.env(0.4, 0.0006, 0.009) * 1.5, 1.32, 0.75)
    t = np.arange(l.n(0.35)) / SR
    put(out, np.sin(2 * np.pi * 235 * t) * np.sin(2 * np.pi * 21 * t) * np.exp(-t / 0.08), 1.34, 0.22)
    return out


@sound("plusk", "Walka", "Skok do wody", "", peak=0.9)
def _(l):
    out = np.zeros(l.n(1.9))
    put(out, l.noise(0.4, 50, 260) * l.env(0.4, 0.004, 0.07), 0.03, 2.6)
    put(out, splash(l, 1.6, 2.6), 0.04, 1.2)
    return out


# ---------- Zwierzęta z programu ----------
@sound("ptaki", "Zwierzęta (na próbę)", "Ptaki w dżungli", "Trzy różne głosy.", peak=0.55)
def _(l):
    out = np.zeros(l.n(6.5))
    def call(secs, points, trill=0, depth=0.0):
        t = np.arange(l.n(secs)) / SR
        f = l.curve(secs, points) * (1 + depth * np.sin(2 * np.pi * trill * t))
        return (l.sweep(f) + 0.18 * l.sweep(f * 2)) * np.sin(np.linspace(0, np.pi, len(t))) ** 0.7
    for base in (0.1, 3.4):
        for k in range(3): put(out, call(0.17, [(0, 2300), (0.5, 3100), (1, 2500)]), base + k * 0.23, 0.6)
        put(out, call(0.5, [(0, 2100), (0.3, 2900), (1, 1900)], 28, 0.05), base + 0.75, 0.7)
    for at in (1.7, 2.15, 5.2, 5.6): put(out, call(0.32, [(0, 900), (0.4, 1240), (1, 1050)]), at, 0.45)
    for k in range(9): put(out, call(0.05, [(0, 4200), (1, 3500)]), 2.7 + k * 0.075, 0.28)
    return l.room(out, 1.3, 0.35, 600, 6000)


@sound("mewa", "Zwierzęta (na próbę)", "Mewa", "", peak=0.6)
def _(l):
    out = np.zeros(l.n(3.4))
    for at, long, g in [(0.05, 0.75, 1), (0.95, 0.34, 0.8), (1.35, 0.32, 0.8), (1.72, 0.3, 0.7), (2.07, 0.3, 0.55)]:
        f = l.curve(long, [(0, 880), (0.18, 1420), (0.5, 1330), (1, 960)]) * (1 + 0.012 * np.sin(2 * np.pi * 38 * np.arange(l.n(long)) / SR))
        voice = sum(l.sweep(f * k) * a for k, a in [(1, 0.7), (2, 1), (3, 0.6), (4, 0.35), (5, 0.18)]) + l.noise(long, 1500, 5000) * 0.35
        put(out, voice * l.curve(long, [(0, 0), (0.12, 1), (0.7, 0.8), (1, 0)]), at, g * 0.4)
    return l.room(out, 0.9, 0.22, 500, 5000)


def growl(l, secs, pitch, points, rough=0.35):
    """Gardłowe warczenie: nierówne impulsy przepuszczone przez pysk."""
    n = l.n(secs)
    out = np.zeros(n + l.n(0.05))
    at = 0.0
    level = l.curve(secs, points)
    while at < secs - 0.02:
        put(out, l.modes(0.04, [310, 640, 1150, 2300], [0.006, 0.005, 0.003, 0.002], [1, 0.7, 0.4, 0.15]), at, level[int(at * SR)] * l.r.uniform(1 - rough, 1))
        at += (1 / pitch) * l.r.uniform(1 - rough / 2, 1 + rough / 2)
    return out[:n] + l.noise(secs, 200, 1800, -0.5) * level * 0.35


@sound("drapieznik", "Zwierzęta (na próbę)", "Warczenie drapieżnika", "Ostrzeżenie przed atakiem.", peak=0.85)
def _(l):
    out = np.zeros(l.n(3))
    put(out, growl(l, 1.5, 44, [(0, 0), (0.3, 0.7), (0.8, 1), (1, 0)]), 0.05)
    put(out, growl(l, 0.75, 78, [(0, 0), (0.12, 1), (0.5, 0.8), (1, 0)], 0.5), 1.75, 1.5)
    return l.room(out, 0.6, 0.2, 80, 2500)


@sound("dzik", "Zwierzęta (na próbę)", "Dzik", "Chrumknięcia i kwik.", peak=0.8)
def _(l):
    out = np.zeros(l.n(2.9))
    for at, long, p in [(0.05, 0.2, 60), (0.36, 0.16, 68), (0.75, 0.26, 55)]: put(out, growl(l, long, p, [(0, 0), (0.2, 1), (1, 0)], 0.5), at, 1.2)
    long = 0.8
    f = l.curve(long, [(0, 620), (0.2, 1150), (0.6, 1020), (1, 640)]) * (1 + 0.03 * l.drift(long, 0.02, -1, 1))
    voice = sum(l.sweep(f * k) * a for k, a in [(1, 1), (2, 0.8), (3, 0.6), (4, 0.4), (5, 0.25)]) * (0.75 + 0.25 * l.drift(long, 0.012, 0, 1)) + l.noise(long, 1200, 5000) * 0.6
    put(out, voice * l.curve(long, [(0, 0), (0.1, 1), (0.7, 0.8), (1, 0)]), 1.5, 0.3)
    return l.room(out, 0.4, 0.15, 150, 3500)


@sound("waz", "Zwierzęta (na próbę)", "Syk węża", "", peak=0.5)
def _(l):
    return np.pad(l.noise(1.7, 3200, 9500) * l.curve(1.7, [(0, 0), (0.12, 0.9), (0.5, 0.55), (0.75, 1), (1, 0)]) * l.drift(1.7, 0.03, 0.75, 1), (l.n(0.05), l.n(0.1)))


def finish(x, peak, loop):
    x = np.atleast_2d(x)
    x = x - x.mean(axis=1, keepdims=True)
    # Pojedyncze trzaski nie mogą ściszać całości, więc najgłośniejsze szczyty są łagodnie zaokrąglone.
    top = np.percentile(np.abs(x), 99.95)
    x = np.tanh(x / top * 1.1) / np.tanh(1.1)
    x *= peak / np.abs(x).max()
    if not loop:
        k = min(x.shape[1], int(0.02 * SR))
        x[:, -k:] *= np.linspace(1, 0, k)
    return x


def main():
    folder = Path(sys.argv[1]); folder.mkdir(parents=True, exist_ok=True)
    names = sys.argv[2:] or list(sounds)
    about = []
    for name in names:
        one = sounds[name]
        x = finish(one["make"](Lab(zlib.crc32(name.encode()))), one["peak"], one["loop"])
        raw = folder / f"{name}.wav"
        with wave.open(str(raw), "wb") as f:
            f.setnchannels(x.shape[0]); f.setsampwidth(2); f.setframerate(SR)
            f.writeframes((x.T * 32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-c:a", "libmp3lame", "-q:a", "4", folder / f"{name}.mp3"], check=True)
        mono = np.abs(x).max(axis=0)
        bars = [float(part.max()) for part in np.array_split(mono, 64)]
        about.append(dict(name=name, **{k: one[k] for k in ("group", "title", "note", "loop")}, secs=round(x.shape[1] / SR, 1), bars=[round(b / max(bars), 2) for b in bars]))
        spectrum = np.abs(np.fft.rfft(x[0])) ** 2
        f = np.fft.rfftfreq(x.shape[1], 1 / SR)
        print(f"{name:12} {x.shape[1] / SR:5.1f} s  rms {np.sqrt((x ** 2).mean()):.3f}  środek {(f * spectrum).sum() / spectrum.sum():6.0f} Hz  {(folder / f'{name}.mp3').stat().st_size // 1024} KB")
    (folder / "lista.json").write_text("[\n" + ",\n".join(json.dumps(one, ensure_ascii=False) for one in about) + "\n]\n")


main()
