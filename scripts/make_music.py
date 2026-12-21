# Composes the piano, lofi and jazz tracks from scratch (no samples, no borrowed melodies).
# Usage: python scripts/make_music.py <out_dir> [track numbers 0..7]   -> one .wav per track (convert to .m4a, see assets/sounds/README.md)
import sys
from functools import lru_cache
from multiprocessing import Pool

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def filt(x, f, kind, order=2):
    return signal.sosfilt(signal.butter(order, f, btype=kind, fs=SR, output="sos"), x, axis=-1)


# ---- Instruments (mono notes) --------------------------------------------------------


@lru_cache(maxsize=None)
def piano(m, vel):
    """Soft felt piano: slightly stretched partials, two strings, a quiet hammer thump. vel 1..10."""
    v, f0 = vel / 10, hz(m)
    n = int(SR * min(7.0, 2.2 + (96 - m) * 0.08))
    t = np.arange(n) / SR
    out = np.zeros(n)
    stiff = 0.00022 * 2 ** ((m - 60) / 14)
    for k in range(1, 22):
        f = k * f0 * np.sqrt(1 + stiff * k * k)
        if f > 9000:
            break
        amp = abs(np.sin(np.pi * k * 0.13)) / k**0.75 * np.exp(-k * (0.46 - 0.22 * v)) * np.exp(-f / 5200)
        slow = (0.55 + 0.11 * k) * 2 ** ((m - 60) / 22)
        env = 0.65 * np.exp(-t * slow * 2.6) + 0.35 * np.exp(-t * slow * 0.65)
        for cents, g in ((-0.7, 0.5), (0.8, 0.5)):
            out += amp * g * env * np.sin(2 * np.pi * f * 2 ** (cents / 1200) * t + k * 0.7)
    rng = np.random.default_rng(m)
    thump = filt(rng.standard_normal(n), 420, "low") * np.exp(-t * 60) * 0.10 * v
    a = int(SR * 0.006)
    out[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    out[-2000:] *= np.linspace(1, 0, 2000)
    return (out + thump) * (0.25 + 0.75 * v)


@lru_cache(maxsize=None)
def rhodes(m, vel):
    """Warm electric piano (FM)."""
    v, f = vel / 10, hz(m)
    n = int(SR * 4.5)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * f * t + (0.35 + 1.1 * v) * np.exp(-t * 2.4) * np.sin(2 * np.pi * f * 1.002 * t))
    tine = 0.07 * v * np.exp(-t * 16) * np.sin(2 * np.pi * min(f * 9, 7000) * t)
    out = (body * np.exp(-t * (0.75 + (m - 48) * 0.012)) + tine) * (0.3 + 0.7 * v) * 0.6
    a = int(SR * 0.005)
    out[:a] *= np.linspace(0, 1, a)
    out[-2000:] *= np.linspace(1, 0, 2000)
    return out


def bass(m, dur):
    t = np.arange(int(SR * dur)) / SR
    x = np.sin(2 * np.pi * hz(m) * t) + 0.28 * np.sin(4 * np.pi * hz(m) * t) * np.exp(-t * 4)
    env = np.minimum(1, t / 0.012) * np.exp(-t * 0.9) * np.minimum(1, (dur - t) / 0.06)
    return np.tanh(x * 1.2) * env * 0.5


def drum(kind, rng):
    if kind == "kick":
        t = np.arange(int(SR * 0.35)) / SR
        ph = 2 * np.pi * np.cumsum(46 + 75 * np.exp(-t * 34)) / SR
        return np.sin(ph) * np.exp(-t * 11) * np.minimum(1, t / 0.002) * 0.95
    if kind == "snare":
        t = np.arange(int(SR * 0.28)) / SR
        hiss = filt(rng.standard_normal(len(t)), [900, 5200], "band") * np.exp(-t * 20)
        return (hiss * 0.55 + 0.35 * np.sin(2 * np.pi * 185 * t) * np.exp(-t * 26)) * np.minimum(1, t / 0.002)
    t = np.arange(int(SR * 0.09)) / SR
    return filt(rng.standard_normal(len(t)), [5500, 11000], "band") * np.exp(-t * 60) * 0.35


@lru_cache(maxsize=None)
def vibes(m, vel):
    """Vibraphone: a bar with its 4x overtone, a soft mallet click and the motor's slow tremolo."""
    v, f = vel / 10, hz(m)
    n = int(SR * 3.0)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.exp(-t * 6) * np.sin(2 * np.pi * f * 3.98 * t)
    x += 0.06 * np.exp(-t * 40) * np.sin(2 * np.pi * min(f * 10, 9000) * t)
    out = x * np.exp(-t * 1.1) * (1 + 0.22 * np.sin(2 * np.pi * 5.5 * t)) * (0.3 + 0.7 * v) * 0.55
    a = int(SR * 0.002)
    out[:a] *= np.linspace(0, 1, a)
    out[-2000:] *= np.linspace(1, 0, 2000)
    return out


@lru_cache(maxsize=None)
def upright(m, dur):
    """Plucked double bass: round, with a little finger thump, dying away quickly."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = hz(m)
    x = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) * np.exp(-t * 7) + 0.18 * np.sin(6 * np.pi * f * t) * np.exp(-t * 12)
    env = np.minimum(1, t / 0.004) * np.exp(-t * 3.2) * np.minimum(1, (dur - t) / 0.03)
    thump = filt(np.random.default_rng(m).standard_normal(n), 300, "low") * np.exp(-t * 70) * 0.5
    return np.tanh((x * env + thump) * 1.4) * 0.5


def cymbal(kind, rng):
    if kind == "ride":
        t = np.arange(int(SR * 0.9)) / SR
        ping = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) for f in (3120, 4370, 5230, 6810)) * 0.08
        wash = filt(rng.standard_normal(len(t)), [4000, 12000], "band") * 0.5
        return (ping * np.exp(-t * 9) + wash * np.exp(-t * 4.5)) * np.minimum(1, t / 0.001) * 0.38
    t = np.arange(int(SR * 0.07)) / SR  # hi-hat closed with the foot
    return filt(rng.standard_normal(len(t)), [3000, 9000], "band") * np.exp(-t * 70) * 0.35


# ---- Mixing --------------------------------------------------------------------------


class Mix:
    def __init__(self, seconds):
        self.x = np.zeros((2, int(SR * seconds)))

    def add(self, note, at, gain=1.0, pan=0.0, hold=None, release=0.35):
        """hold: lift the key after this many seconds (the note then fades over `release`)."""
        i = max(0, int(at * SR))
        if hold is not None and int(hold * SR) < len(note):
            h, r = int(hold * SR), int(release * SR)
            note = note[: h + r].copy()
            tail = len(note) - h
            note[h:] *= np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
        note = note[: self.x.shape[1] - i]
        if len(note) <= 0:
            return
        a = (pan + 1) * np.pi / 4
        self.x[0, i : i + len(note)] += note * gain * np.cos(a) * 1.414
        self.x[1, i : i + len(note)] += note * gain * np.sin(a) * 1.414


def reverb(x, seconds, wet, seed, bright=3800):
    rng = np.random.default_rng(seed)
    n = int(SR * seconds)
    t = np.arange(n) / SR
    out = []
    for ch in range(2):
        ir = filt(rng.standard_normal(n), bright, "low") * np.exp(-t * 6.9 / seconds) * np.minimum(1, t / 0.02)
        ir /= np.sqrt(np.sum(ir**2))
        out.append(signal.fftconvolve(x[ch], ir)[: x.shape[1]])
    return x + wet * filt(np.array(out), 180, "high")


def wobble(x, depth=0.0011):
    """Old tape: the pitch drifts very slightly."""
    n = x.shape[1]
    t = np.arange(n) / SR
    pos = np.arange(n) + SR * depth * (np.sin(2 * np.pi * 0.43 * t) + 0.35 * np.sin(2 * np.pi * 1.7 * t))
    return np.array([np.interp(pos, np.arange(n), c) for c in x])


def crackle(n, rng):
    dust = np.zeros(n)
    idx = rng.integers(0, n, int(n / SR * 9))
    dust[idx] = rng.uniform(-1, 1, len(idx)) * rng.uniform(0.2, 1, len(idx)) ** 2
    return filt(dust, [900, 7000], "band") * 0.16 + filt(rng.standard_normal(n), [400, 6000], "band") * 0.0035


def rain(n, rng):
    out = []
    for _ in range(2):
        h = filt(rng.standard_normal(n), [500, 6500], "band")
        low = filt(rng.standard_normal(n), 500, "low")
        out.append(h / h.std() * 0.011 + low / low.std() * 0.007)
    return np.array(out)


def finish(x, fade_in, fade_out):
    x = filt(x, 32, "high")
    x *= 0.095 / np.sqrt(np.mean(x**2))
    x = np.tanh(x * 1.15) / 1.15
    peak = np.max(np.abs(x))
    if peak > 0.85:
        x *= 0.85 / peak
    a, b = int(SR * fade_in), int(SR * fade_out)
    x[:, :a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    x[:, -b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


# ---- Composing -----------------------------------------------------------------------


def near(m, pool):
    return min(pool, key=lambda p: (abs(p - m), p))


def melody(chords, scale, lo, hi, rhythms, rng, start):
    """A small theme (4 bars) that comes back with small changes, so it feels like a tune and not like chance."""
    notes = [m for m in range(lo, hi + 1) if m % 12 in scale]
    theme = [(rhythms[rng.integers(len(rhythms))], [int(rng.choice([-2, -1, -1, 1, 1, 2])) for _ in range(8)]) for _ in range(4)]
    bars, pos = [], notes.index(near(start, notes))
    for b, chord in enumerate(chords):
        rhythm, moves = theme[b % 4]
        if b % 8 >= 6:  # the end of each phrase calms down
            rhythm = rhythm[:2]
        if b % 8 == 0:
            pos = notes.index(near(start, notes))
        tones = [m for m in notes if m % 12 in {c % 12 for c in chord}]
        bar = []
        for i, (beat, length) in enumerate(rhythm):
            step = moves[i] if rng.random() > 0.2 else -moves[i]
            pos = int(np.clip(pos + step, 0, len(notes) - 1))
            if i == 0 or length >= 1.5:  # long notes rest on the chord
                pos = notes.index(near(notes[pos], tones))
            bar.append((beat, length, notes[pos]))
        bars.append(bar)
    return bars


def piano_piece(name, bpm, beats, chords, scale, pattern, rhythms, seed, start, with_rain=False, rests=()):
    rng = np.random.default_rng(seed)
    q = 60 / bpm
    total = len(chords) * beats * q + 7
    mix = Mix(total)
    tune = melody(chords, scale, 67, 88, rhythms, rng, start)
    for b, ch in enumerate(chords):
        slow = 1.0 if b < len(chords) - 1 else 1.35  # breathe at the very end
        t0 = 0.4 + b * beats * q
        bar_len = beats * q
        swell = 0.85 + 0.15 * np.sin(2 * np.pi * b / 16)
        for beat, idx in pattern:
            if b == len(chords) - 1 and beat >= beats / 2:
                continue
            m = ch[idx % len(ch)] + 12 * (idx // len(ch))
            vel = int(np.clip(round((4.2 if beat == 0 else 3.0) * swell + rng.normal(0, 0.35)), 1, 10))
            at = t0 + beat * q * slow + rng.normal(0, 0.007)
            mix.add(piano(m, vel), at, 0.62, pan=(m - 62) / 60, hold=bar_len - beat * q + 0.25, release=0.5)
        if b in rests or b % 16 in (0, 1) and b < 2:
            continue
        for beat, length, m in tune[b]:
            vel = int(np.clip(round(5.6 * swell + (0.8 if beat == 0 else 0) + rng.normal(0, 0.5)), 2, 9))
            at = t0 + beat * q * slow + rng.normal(0.008, 0.009)
            mix.add(piano(m, vel), at, 0.8, pan=(m - 66) / 60, hold=length * q + 0.5, release=0.6)
    x = reverb(filt(mix.x, 6500, "low", 1), 2.6, 0.42, seed)
    if with_rain:
        x = x * (0.095 / np.sqrt(np.mean(x**2)))
        x = x + rain(x.shape[1], rng) * 2.2
    return name, finish(x, 1.5 if with_rain else 0.05, 3.5)


def lofi_piece(name, bpm, chords, scale, keys, rhythms, kicks, seed, start, swing=0.57):
    rng = np.random.default_rng(seed)
    q = 60 / bpm
    n_bars = len(chords)
    total = n_bars * 4 * q + 5
    music, low, beat_mix = Mix(total), Mix(total), Mix(total)
    tune = melody(chords, scale, 69, 86, rhythms, rng, start)
    play = {"rhodes": rhodes, "piano": lambda m, v: piano(m, min(10, v + 2)) * 1.9}[keys]

    def when(b, beat):  # swing the off-beat eighths
        frac = beat % 1
        return 0.3 + (b * 4 + beat - frac + (swing if abs(frac - 0.5) < 1e-6 else frac)) * q

    duck = np.ones(music.x.shape[1])
    for b, ch in enumerate(chords):
        sec = b % 16
        drums_on = 4 <= b < n_bars - 2 and not (sec in (0, 1) and b >= 32)
        # Chords: one lazy strum, and a small answer later in the bar
        for beat, g in ((0, 1.0), (2.5, 0.6)) if b < n_bars - 1 else ((0, 1.0),):
            for i, m in enumerate(ch[1:]):
                at = when(b, beat) + i * 0.013 + rng.normal(0, 0.004)
                hold = (2.3 if beat == 0 else 1.35) * q if b < n_bars - 1 else 4
                music.add(play(m, 4 if beat == 0 else 3), at, 0.4 * g, pan=(i - 1.5) * 0.22, hold=hold, release=0.3)
        if b >= 2 and b < n_bars - 1:
            root = ch[0]
            low.add(bass(root, 1.6 * q), when(b, 0), 0.75)
            low.add(bass(root + (7 if b % 2 else 0), 0.9 * q), when(b, 2.5), 0.6)
            if b % 4 == 3:
                low.add(bass(root + 12, 0.45 * q), when(b, 3.5), 0.4)
        if b >= 8 and sec not in (6, 7, 14, 15) and b < n_bars - 2 or b in (n_bars - 3,):
            for beat, length, m in tune[b]:
                at = when(b, beat) + rng.normal(0.014, 0.008)
                music.add(play(m, int(rng.integers(4, 7))), at, 0.46, pan=0.18, hold=length * q, release=0.4)
        if drums_on:
            for beat in kicks[b % len(kicks)]:
                at = when(b, beat)
                beat_mix.add(drum("kick", rng), at, 0.46)
                i, w = int(at * SR), int(0.22 * SR)
                duck[i : i + w] = np.minimum(duck[i : i + w], np.linspace(0.72, 1, w)[: len(duck[i : i + w])])
            for beat in (1, 3):
                beat_mix.add(drum("snare", rng), when(b, beat) + 0.012, 0.40 * rng.uniform(0.9, 1.05), pan=0.05)
            for e in range(8):
                if rng.random() < 0.92:
                    beat_mix.add(drum("hat", rng), when(b, e / 2) + rng.normal(0, 0.004), (0.6 if e % 2 else 0.4) * rng.uniform(0.75, 1.1), pan=-0.25)
    t = np.arange(music.x.shape[1]) / SR
    pan = 0.12 * np.sin(2 * np.pi * t * 0.9)
    keys_x = reverb(filt(music.x * np.array([1 + pan, 1 - pan]), 5200, "low"), 1.6, 0.26, seed, 3000)
    x = wobble(keys_x * duck) * 1.0 + low.x * 0.34 * duck + filt(reverb(beat_mix.x, 0.5, 0.10, seed + 1), 7000, "low")
    x = x / np.sqrt(np.mean(x**2)) * 0.095 + crackle(x.shape[1], rng)
    return name, finish(filt(x, 10000, "low", 1), 1.0, 3.5)


def walk(chords, b, rng):
    """Four bass notes a bar: the root, two chord or scale notes, then a half step into the next root."""
    root = chords[b][0]
    nxt = chords[(b + 1) % len(chords)][0]
    third = min((c - root) % 12 for c in chords[b][1:] if (c - root) % 12 in (3, 4)) if any((c - root) % 12 in (3, 4) for c in chords[b][1:]) else 4
    up = rng.random() < 0.5
    two = root + (2 if up else 7)
    three = root + (third if up else 5)
    four = nxt + (1 if rng.random() < 0.5 else -1)
    notes = [root, two, three, four]
    return [n + 12 * (n < 31) - 12 * (n > 52) for n in notes]


def jazz_piece(name, bpm, chords, scale, lead, comp, head_r, solo_r, form, seed, start, swing=0.62):
    """Fast swing: walking bass, ride cymbal, short comping chords and a bebop-ish tune.
    form: a list of 'head' / 'solo', one per time through the chords."""
    rng = np.random.default_rng(seed)
    q = 60 / bpm
    n = len(chords)
    seq = [(sec, i) for sec in form for i in range(n)]
    total = (len(seq) + 1) * 4 * q + 5
    keys, low, kit = Mix(total), Mix(total), Mix(total)
    head = melody(chords, scale, 67, 86, head_r, np.random.default_rng(seed), start)
    solos = [melody(chords, scale, 65, 89, solo_r, np.random.default_rng(seed + 100 + k), start + (k % 2) * 3) for k in range(form.count("solo"))]
    play_lead = {"vibes": vibes, "piano": lambda m, v: piano(m, min(10, v + 2)) * 1.8}[lead]
    play_comp = {"rhodes": rhodes, "piano": lambda m, v: piano(m, v) * 1.7}[comp]
    comps = [(0,), (1.5,), (0, 2.5), (1.5, 3.5), (0.5, 2), (2.5,), (0, 1.5, 3)]

    def when(b, beat):
        frac = beat % 1
        return 0.3 + (b * 4 + beat - frac + (swing if abs(frac - 0.5) < 1e-6 else frac)) * q

    solo_no = -1
    for b, (sec, i) in enumerate(seq):
        if i == 0 and sec == "solo":
            solo_no += 1
        ch = chords[i]
        intro = b < 2
        # bass walks
        if not intro:
            for beat, m in enumerate(walk(chords, i, rng)):
                low.add(upright(m, q * 1.05), when(b, beat) + rng.normal(0, 0.003), 0.95 * (1.08 if beat == 0 else 1))
        # drums: ride "ding, ding-a ding, ding-a", foot hat on 2 and 4, soft snare chatter in the solos
        for beat in (0, 1, 1.5, 2, 3, 3.5):
            g = 0.55 if beat % 1 else (0.8 if beat in (1, 3) else 0.7)
            kit.add(cymbal("ride", rng), when(b, beat) + rng.normal(0, 0.003), g * rng.uniform(0.85, 1.05), pan=0.35)
        if not intro:
            for beat in (1, 3):
                kit.add(cymbal("hat", rng), when(b, beat), 0.6, pan=-0.2)
            for beat in range(4):
                kit.add(drum("kick", rng), when(b, beat), 0.10)
            if sec == "solo" and rng.random() < 0.55:
                kit.add(drum("snare", rng), when(b, rng.choice([1.5, 2.5, 3.5])), 0.16 * rng.uniform(0.7, 1.2), pan=0.05)
            if i == n - 1:  # a little fill into the next chorus
                kit.add(drum("snare", rng), when(b, 3.5), 0.32, pan=0.05)
        # comping: short stabs, pushed off the beat
        for beat in comps[int(rng.integers(len(comps)))]:
            for j, m in enumerate(ch[1:]):
                at = when(b, beat) + j * 0.006 + rng.normal(0, 0.004)
                keys.add(play_comp(m, int(rng.integers(3, 5))), at, 0.36, pan=-0.25 + j * 0.06, hold=q * 0.55, release=0.12)
        # the tune
        if intro:
            continue
        bars = head if sec == "head" else solos[solo_no]
        for beat, length, m in bars[i]:
            at = when(b, beat) + rng.normal(0.006, 0.005)
            vel = int(np.clip(5 + (1 if beat % 1 == 0 else 0) + rng.normal(0, 0.7), 3, 9))
            keys.add(play_lead(m, vel), at, 0.55, pan=0.15, hold=max(0.12, length * q * 0.92), release=0.12)
    # ending: one held chord and a cymbal
    end = len(seq)
    for j, m in enumerate(chords[0][1:]):
        keys.add(play_comp(m, 5), when(end, 0) + j * 0.02, 0.45, pan=-0.25 + j * 0.06, hold=3.0, release=1.0)
    low.add(upright(chords[0][0], 2.5), when(end, 0), 1.0)
    kit.add(cymbal("ride", rng), when(end, 0), 1.0, pan=0.35)
    x = reverb(filt(keys.x, 7000, "low"), 1.4, 0.22, seed, 3500) + low.x * 0.42 + reverb(kit.x, 0.6, 0.12, seed + 1)
    return name, finish(filt(x, 12000, "low", 1), 0.05, 2.5)


# ---- The tracks ------------------------------------------------------------------

CMAJ, FMAJ, AMIN = {0, 2, 4, 7, 9}, {5, 7, 9, 0, 2}, {9, 0, 2, 4, 7}
ABMAJ, DMAJ, GMAJ = {8, 10, 0, 3, 5}, {2, 4, 6, 9, 11}, {7, 9, 11, 2, 4}

SLOW = [[(0, 2), (2, 1), (3, 1)], [(0, 1.5), (1.5, 0.5), (2, 2)], [(0, 3), (3, 1)], [(0.5, 0.5), (1, 1), (2, 2)]]
WALTZ = [[(0, 2), (2, 1)], [(0, 3)], [(0, 1), (1, 1), (2, 1)], [(0, 1.5), (1.5, 1.5)]]
LAZY = [[(0.5, 0.5), (1, 1), (2.5, 1.5)], [(0, 1), (1.5, 0.5), (2, 1.5)], [(1, 0.5), (1.5, 1), (3, 1)], [(0, 1.5), (2.5, 0.5), (3, 1)]]

# Each piano chord: low note first, then the notes the left hand rolls through
MORNING_A = [(48, 55, 59, 64), (47, 55, 59, 62), (45, 52, 59, 60), (41, 53, 57, 64), (48, 55, 59, 64), (40, 52, 55, 59), (41, 53, 57, 60), (43, 50, 57, 60)]
MORNING_B = [(45, 52, 57, 60), (43, 50, 55, 59), (41, 48, 57, 60), (48, 55, 60, 64), (38, 50, 57, 60), (45, 52, 55, 60), (41, 53, 57, 60), (43, 50, 55, 62)]
SNOW_A = [(41, 57, 60, 64), (40, 55, 60, 64), (38, 53, 57, 60), (36, 52, 55, 58), (46, 53, 57, 62), (45, 52, 55, 60), (43, 53, 58, 62), (36, 52, 55, 60)]
SNOW_B = [(38, 53, 57, 60), (45, 52, 57, 60), (46, 53, 58, 62), (41, 53, 57, 60), (43, 53, 58, 62), (38, 53, 57, 60), (43, 50, 58, 62), (36, 52, 58, 60)]
WINDOW_A = [(45, 52, 59, 60), (41, 52, 57, 60), (48, 55, 59, 64), (43, 50, 57, 59), (38, 53, 57, 64), (45, 52, 55, 60), (41, 53, 57, 60), (40, 52, 56, 59)]
WINDOW_B = [(41, 53, 57, 64), (43, 50, 59, 62), (40, 52, 55, 62), (45, 52, 57, 60), (38, 50, 57, 60), (43, 53, 57, 59), (48, 52, 55, 59), (40, 52, 57, 59)]

NIGHT = [(41, 56, 60, 63, 67), (34, 53, 56, 61, 65), (39, 55, 61, 65, 72), (44, 55, 60, 63, 70)]
NIGHT_B = [(37, 53, 56, 60, 63), (36, 55, 58, 63, 65), (41, 56, 60, 63, 67), (39, 55, 58, 61, 65)]
TEA = [(40, 55, 59, 62, 66), (33, 55, 59, 61, 66), (38, 54, 57, 61, 64), (35, 54, 57, 62, 64)]
TEA_B = [(43, 54, 59, 62, 64), (42, 54, 57, 61, 64), (40, 55, 59, 62, 66), (33, 55, 59, 62, 64)]
NAP = [(43, 54, 59, 62, 66), (40, 55, 59, 62, 66), (36, 55, 59, 62, 64), (38, 54, 57, 60, 64)]
NAP_B = [(36, 52, 55, 59, 62), (35, 50, 54, 57, 62), (33, 52, 55, 60, 64), (38, 52, 57, 60, 64)]


# Jazz: every chord is (bass note, then the comping notes)
QUICK = [(43, 53, 57, 58, 62), (36, 52, 55, 58, 62), (41, 52, 57, 60, 64), (38, 53, 57, 60, 64),
         (43, 53, 57, 58, 62), (36, 52, 55, 58, 62), (45, 55, 59, 60, 64), (38, 54, 57, 60, 64),
         (43, 53, 57, 58, 62), (36, 52, 55, 58, 62), (41, 52, 57, 60, 64), (46, 56, 58, 62, 65),
         (45, 55, 59, 60, 64), (38, 54, 57, 60, 64), (43, 53, 57, 58, 62), (36, 52, 55, 58, 64)]
BEE = [(36, 51, 55, 58, 62), (41, 51, 56, 60, 63), (36, 51, 55, 58, 62), (36, 51, 55, 58, 61),
       (41, 51, 56, 60, 63), (41, 51, 56, 60, 63), (36, 51, 55, 58, 62), (45, 51, 54, 57, 60),
       (44, 54, 58, 60, 63), (43, 53, 56, 59, 63), (36, 51, 55, 58, 62), (43, 53, 56, 59, 62)]
F_MAJ7, C_MIN = {5, 7, 9, 10, 0, 2, 4}, {0, 2, 3, 5, 7, 8, 10}
BOP_HEAD = [[(0, 0.5), (0.5, 0.5), (1, 0.5), (1.5, 0.5), (2, 1), (3.5, 0.5)], [(0, 1.5), (1.5, 0.5), (2.5, 1.5)],
            [(0.5, 0.5), (1, 0.5), (1.5, 0.5), (2, 0.5), (2.5, 1)], [(0, 1), (1.5, 0.5), (2, 2)]]
BOP_SOLO = [[(0, 0.5), (0.5, 0.5), (1, 0.5), (1.5, 0.5), (2, 0.5), (2.5, 0.5), (3, 0.5), (3.5, 0.5)],
            [(0.5, 0.5), (1, 0.5), (1.5, 0.5), (2, 0.5), (2.5, 0.5), (3, 1)],
            [(0, 0.5), (0.5, 0.5), (1, 1), (2, 0.5), (2.5, 0.5), (3, 0.5), (3.5, 0.5)],
            [(0, 0.5), (0.5, 0.5), (1, 0.5), (1.5, 0.5), (2.5, 1.5)]]


def build(i):
    if i == 0:
        c = MORNING_A + MORNING_B + MORNING_A + MORNING_B + [MORNING_A[0]]
        return piano_piece("morning-light", 64, 4, c, CMAJ, [(k / 2, [0, 1, 2, 3, 5, 3, 2, 1][k]) for k in range(8)], SLOW, 11, 76, rests=(7, 15, 23, 32))
    if i == 1:
        c = SNOW_A + SNOW_B + SNOW_A + SNOW_B + SNOW_A + [SNOW_A[0]]
        return piano_piece("sleepy-snow", 66, 3, c, FMAJ, [(0, 0), (1, 1), (1, 2), (1, 3), (2, 2), (2, 3)], WALTZ, 23, 77, rests=(7, 15, 23, 31, 40))
    if i == 2:
        c = WINDOW_A + WINDOW_B + WINDOW_A + WINDOW_B + [WINDOW_A[0]]
        return piano_piece("rainy-window", 60, 4, c, AMIN, [(0, 0), (0.5, 1), (1, 2), (1.5, 3), (2.5, 2), (3, 3)], SLOW, 37, 76, with_rain=True, rests=(7, 15, 23, 32))
    form = lambda a, b: a * 4 + b * 2 + a * 2 + b * 2 + a  # 44 bars
    if i == 3:
        return lofi_piece("night-study", 74, form(NIGHT, NIGHT_B), ABMAJ, "rhodes", LAZY, [(0, 2.5), (0, 1.5, 2.5)], 41, 75)
    if i == 4:
        return lofi_piece("warm-tea", 80, form(TEA, TEA_B), DMAJ, "rhodes", LAZY, [(0, 2), (0, 0.5, 2.5)], 58, 76, swing=0.6)
    if i == 5:
        return lofi_piece("cat-nap", 70, form(NAP, NAP_B), GMAJ, "piano", LAZY, [(0, 2.5), (0, 2)], 64, 74, swing=0.6)
    if i == 6:
        return jazz_piece("quick-steps", 184, QUICK, F_MAJ7, "vibes", "piano", BOP_HEAD, BOP_SOLO, ["head", "head", "solo", "solo", "head", "head"], 71, 77)
    return jazz_piece("busy-bee", 200, BEE, C_MIN, "piano", "rhodes", BOP_HEAD, BOP_SOLO, ["head", "head", "solo", "solo", "solo", "head", "head", "head", "head"][:8], 83, 75)


def save(i):
    name, x = build(i)
    wavfile.write(f"{sys.argv[1]}/{name}.wav", SR, (x.T * 32767).astype(np.int16))
    win = x[:, : x.shape[1] // SR * SR].reshape(2, -1, SR)
    rms = 20 * np.log10(np.sqrt(np.mean(win**2, axis=(0, 2))) + 1e-9)
    spec = np.abs(np.fft.rfft(x.mean(0))) ** 2
    f = np.fft.rfftfreq(x.shape[1], 1 / SR)
    share = [round(float(spec[(f >= a) & (f < b)].sum() / spec.sum() * 100), 1) for a, b in ((0, 120), (120, 500), (500, 2000), (2000, 20000))]
    return f"{name}: {x.shape[1] / SR:.0f}s peak {np.max(np.abs(x)):.2f} loudness {np.median(rms):.1f}dB range {rms[3:-5].min():.1f}..{rms[3:-5].max():.1f} bands<120/500/2k/up {share}"


if __name__ == "__main__":
    which = [int(a) for a in sys.argv[2:]] or range(8)
    with Pool(6) as pool:
        for line in pool.imap(save, which):
            print(line)
