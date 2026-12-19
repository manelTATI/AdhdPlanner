# Calm sounds

These three loops were made from scratch with `scripts/make_sounds.py` (no recorded samples),
so they are our own work and free to use. They are released under CC0.

- `rain.wav`: soft rain
- `brown-noise.wav`: brown noise
- `forest.wav`: wind, leaves and birds

## Add a track

1. Drop the file in this folder (mp3, m4a or wav). Only use sounds you have a licence for.
2. Add one line to `src/data/tracks.ts`, for example:
   `{ id: 'lofi-1', title: 'Late night study', kind: 'lofi', file: require('../../assets/sounds/late-night.mp3') },`
