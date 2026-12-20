# Moves the index ("moov") of every .m4a in a folder to the front, so the sound starts before the whole file has loaded.
# Usage: python scripts/faststart.py assets/sounds   (safe to run again)
import glob
import struct
import sys


def boxes(b, start, end):
    while start < end:
        size, kind = struct.unpack(">I4s", b[start : start + 8])
        assert size >= 8, "unexpected box"
        yield kind, start, size
        start += size


def shift(b, start, end, by):
    """Every chunk position in the index moves by `by` bytes."""
    for kind, at, size in boxes(b, start, end):
        if kind in (b"trak", b"mdia", b"minf", b"stbl"):
            shift(b, at + 8, at + size, by)
        elif kind in (b"stco", b"co64"):
            n, fmt, w = struct.unpack(">I", b[at + 12 : at + 16])[0], *((">I", 4) if kind == b"stco" else (">Q", 8))
            for i in range(n):
                p = at + 16 + i * w
                struct.pack_into(fmt, b, p, struct.unpack_from(fmt, b, p)[0] + by)


for path in sorted(glob.glob(f"{sys.argv[1]}/*.m4a")):
    data = open(path, "rb").read()
    parts = {k: (at, size) for k, at, size in boxes(data, 0, len(data))}
    (moov_at, moov_size), (mdat_at, _) = parts[b"moov"], parts[b"mdat"]
    if moov_at < mdat_at:
        continue
    moov = bytearray(data[moov_at : moov_at + moov_size])
    shift(moov, 8, len(moov), moov_size)
    open(path, "wb").write(data[:mdat_at] + moov + data[mdat_at:moov_at] + data[moov_at + moov_size :])
    print("ok", path)
