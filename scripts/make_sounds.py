# Makes the three "Calm sounds" from scratch (no samples), as seamless loops.
# Usage: python make_sounds.py <out_dir>
import sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 22050
SECONDS = 40
FADE = 3  # crossfade seconds used to make the loop seamless
rng = np.random.default_rng(7)
N = SR * (SECONDS + FADE)
t = np.arange(N) / SR


def bandpass(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], btype="band", fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def lowpass(x, hi, order=2):
    return signal.sosfilt(signal.butter(order, hi, btype="low", fs=SR, output="sos"), x)


def highpass(x, lo, order=2):
    return signal.sosfilt(signal.butter(order, lo, btype="high", fs=SR, output="sos"), x)


def brown(n):
    w = rng.standard_normal(n)
    b = signal.lfilter([1.0], [1.0, -0.995], w)  # leaky integrator, no drift
    return highpass(b, 25)


def loop(x):
    """Crossfade the extra tail into the start so the end joins the start smoothly."""
    body, tail = x[: SR * SECONDS].copy(), x[SR * SECONDS :]
    f = len(tail)
    ramp = np.sin(np.linspace(0, np.pi / 2, f)) ** 2
    body[:f] = body[:f] * ramp + tail * (1 - ramp)
    return body


def save(path, x, peak=0.6):
    x = x / np.max(np.abs(x)) * peak
    wavfile.write(path, SR, (x * 32767).astype(np.int16))


def rain():
    hiss = bandpass(rng.standard_normal(N), 400, 7000) * 0.55
    body = lowpass(brown(N), 900) * 0.9
    drops = np.zeros(N)
    for _ in range(SECONDS * 140):  # many small drops
        i = rng.integers(0, N - 800)
        ln = rng.integers(150, 700)
        env = np.exp(-np.linspace(0, 9, ln))
        drops[i : i + ln] += rng.standard_normal(ln) * env * rng.uniform(0.05, 0.4)
    drops = bandpass(drops, 1200, 6500)
    swell = 1 + 0.15 * np.sin(2 * np.pi * t / 11.5)  # rain gets a bit heavier and lighter
    return (hiss / np.std(hiss) * 0.5 + body / np.std(body) * 0.35 + drops / np.std(drops) * 0.4) * swell


def noise():
    b = lowpass(brown(N), 1200)
    return b * (1 + 0.05 * np.sin(2 * np.pi * t / 17.0))


def forest():
    wind = lowpass(brown(N), 500)
    wind = wind / np.std(wind) * (0.55 + 0.3 * np.sin(2 * np.pi * t / 13.0) ** 2)
    leaves = bandpass(rng.standard_normal(N), 1500, 5000)
    leaves = leaves / np.std(leaves) * 0.08 * (0.5 + 0.5 * np.sin(2 * np.pi * t / 7.3 + 1) ** 2)
    birds = np.zeros(N)
    pos = 0.6
    while pos < SECONDS + FADE - 2:
        f0 = rng.uniform(2200, 4200)
        notes = rng.integers(2, 6)
        start = pos
        for _ in range(notes):
            d = rng.uniform(0.06, 0.16)
            n = int(d * SR)
            tt = np.arange(n) / SR
            sweep = f0 * (1 + rng.uniform(-0.25, 0.25) * tt / d)
            ph = 2 * np.pi * np.cumsum(sweep) / SR
            env = np.sin(np.pi * tt / d) ** 2
            tone = (np.sin(ph) + 0.25 * np.sin(2 * ph)) * env * rng.uniform(0.25, 0.5)
            i = int(start * SR)
            birds[i : i + n] += tone
            start += d + rng.uniform(0.04, 0.12)
        pos = start + rng.uniform(1.2, 4.0)
    birds = bandpass(birds, 1500, 8000)
    return wind + leaves + birds / max(1e-9, np.max(np.abs(birds))) * 0.9


out = sys.argv[1]
save(f"{out}/rain.wav", loop(rain()))
save(f"{out}/brown-noise.wav", loop(noise()), peak=0.5)
save(f"{out}/forest.wav", loop(forest()))
print("ok")
