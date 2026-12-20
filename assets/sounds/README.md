# Calm sounds

Everything here was made from scratch (no recorded samples, no borrowed melodies),
so it is our own work and free to use. It is released under CC0.

- Made with `scripts/make_sounds.py`: `rain.wav`, `forest.wav`, `brown-noise.wav`
- Piano, made with `scripts/make_music.py`: `morning-light.m4a`, `sleepy-snow.m4a`, `rainy-window.m4a`
- Lofi, made with `scripts/make_music.py`: `night-study.m4a`, `warm-tea.m4a`, `cat-nap.m4a`

To change the music: edit `scripts/make_music.py`, run `python scripts/make_music.py <folder>`, then turn the
wav files into small m4a files with `powershell -File scripts/to_m4a.ps1 <folder> assets/sounds` (Windows).

## Add a track

1. Drop the file in this folder (mp3, m4a or wav). Only use sounds you have a licence for.
2. Add one line to `src/data/tracks.ts`, for example:
   `{ id: 'lofi-1', title: 'Late night study', kind: 'lofi', file: require('../../assets/sounds/late-night.mp3') },`
