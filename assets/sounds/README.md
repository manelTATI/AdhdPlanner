# Calm sounds

Everything here except Mozart was made from scratch (no recorded samples, no borrowed melodies),
so it is our own work and free to use. It is released under CC0.

- Made with `scripts/make_sounds.py`: `rain.wav`, `forest.wav`, `brown-noise.wav`
- Piano, made with `scripts/make_music.py`: `morning-light.m4a`, `sleepy-snow.m4a`, `rainy-window.m4a`
- Lofi, made with `scripts/make_music.py`: `night-study.m4a`, `warm-tea.m4a`, `cat-nap.m4a`
- Fast jazz (swing), made with `scripts/make_music.py`: `quick-steps.m4a`, `busy-bee.m4a`
- Focus timer, made with `scripts/make_done_sounds.py`: `round-done.m4a` ("ring ring": end of a round, and reminders), `break-over.m4a` (end of the break)

## Mozart

Public domain recordings from the Musopen Kickstarter project (2012), downloaded from
https://archive.org/details/MusopenCollectionAsFlac (Public Domain Mark 1.0). The volume was evened out.

- `figaro-overture.m4a`: Le nozze di Figaro, K. 492, overture
- `magic-flute-overture.m4a`: Die Zauberflöte, K. 620, overture
- `quartet-19-finale.m4a`: String Quartet No. 19 in C, K. 465, 4th movement
- `symphony-40.m4a`: Symphony No. 40 in G minor, K. 550, 1st movement

## Change the music

To change the piano, lofi and jazz: edit `scripts/make_music.py`, run `python scripts/make_music.py <folder>`, then turn the
wav files into small m4a files with `powershell -File scripts/to_m4a.ps1 <folder> assets/sounds` (Windows) and
`python scripts/faststart.py assets/sounds`, so they start quickly on phones.

## Add a track

1. Drop the file in this folder (mp3, m4a or wav). Only use sounds you have a licence for.
2. Add one line to `src/data/tracks.ts`, for example:
   `{ id: 'lofi-1', title: 'Late night study', kind: 'lofi', file: require('../../assets/sounds/late-night.mp3') },`
