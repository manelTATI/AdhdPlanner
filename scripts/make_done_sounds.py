# Makes the two Focus timer sounds from scratch (no samples).
# Usage: python scripts/make_done_sounds.py <out_dir>   (then convert to .m4a, see assets/sounds/README.md)
import os
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
rng = np.random.default_rng(3)


def tone(note, secs, partials):
    """One bell note. partials: (frequency ratio, loudness, how fast it fades)."""
    f = 440 * 2 ** ((note - 69) / 12)
    t = np.arange(int(SR * secs)) / SR
    x = sum(a * np.exp(-t * d) * np.sin(2 * np.pi * f * r * t) for r, a, d in partials)
    n = int(SR * 0.004)
    x[:n] *= np.linspace(0, 1, n)
    x[-3000:] *= np.linspace(1, 0, 3000)
    return x


BELL = [(1, 1, 1.6), (2, 0.5, 2.4), (2.76, 0.35, 3.5), (5.4, 0.15, 7)]
CHIME = [(1, 1, 1.8), (2.76, 0.3, 3.2), (5.4, 0.12, 6)]


def song(secs, notes):
    """notes: (start second, sound, loudness)"""
    out = np.zeros(int(SR * secs))
    for at, x, g in notes:
        i = int(at * SR)
        x = x[: len(out) - i]
        out[i : i + len(x)] += x * g
    return out


def room(x, wet=0.18):
    """A little echo, like a small room."""
    n = int(SR * 1.2)
    echo = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 5)
    w = signal.fftconvolve(x, echo)[: len(x)]
    return x / np.abs(x).max() + wet * w / np.abs(w).max()


SOUNDS = {
    "break-over": song(3.2, [(0, tone(76, 3, BELL), 1), (0.45, tone(72, 2.7, BELL), 0.9)]),
    # Ring ring! Two quick trills of a small bell, three times.
    "round-done": song(6.4, [(call * 2 + burst * 0.62 + i * 0.06, tone(84 if i % 2 else 88, 0.7, CHIME), 1) for call in range(3) for burst in range(2) for i in range(7)]),
}

for name, x in SOUNDS.items():
    x = room(x)
    x[-6000:] *= np.linspace(1, 0, 6000)
    wavfile.write(os.path.join(sys.argv[1], name + ".wav"), SR, (x / np.abs(x).max() * 0.9 * 32767).astype(np.int16))
