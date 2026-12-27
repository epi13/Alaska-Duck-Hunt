"""Build subtle original husky pose variations from the checked-in master (Pillow)."""
import hashlib
import json
import re
from pathlib import Path

from PIL import Image

BASE = Path(__file__).resolve().parents[1]
ARCHIVE = BASE / "assets/generated/characters/alaska-husky"
RUNTIME = BASE / "assets/runtime/characters/alaska-husky"
SIZE = 128


def smooth(value):
    t = max(0, min(1, value))
    return t * t * (3 - 2 * t)


def cell_data(cell):
    return (cell.get_flattened_data() if hasattr(cell, "get_flattened_data") else cell.getdata())


def despill(cell):
    """Remap only green key residue to the closest existing fur shade."""
    def key_spill(pixel):
        r, g, b, a = pixel
        return a and g > r + 5 and g > b * 1.30

    palette = {p for p in cell_data(cell) if p[3] and not key_spill(p)}
    out = cell.copy()
    for y in range(SIZE):
        for x in range(SIZE):
            pixel = cell.getpixel((x, y))
            if key_spill(pixel):
                r, g, b, _ = pixel
                nearby = {
                    cell.getpixel((xx, yy))
                    for xx in range(max(0, x - 3), min(SIZE, x + 4))
                    for yy in range(max(0, y - 3), min(SIZE, y + 4))
                }.intersection(palette)
                out.putpixel((x, y), min(nearby or palette, key=lambda p: (
                    (p[0] - r) ** 2 + (p[1] - min(g, r - 4)) ** 2 + (p[2] - b) ** 2, p,
                )))
    return out


def shifted_pose(cell, *, tail, head, breath):
    """Nearest-neighbor inverse offset; don't shift the paws/contact baseline."""
    out = Image.new("RGBA", cell.size)
    for y in range(SIZE):
        for x in range(SIZE):
            rear = smooth((42 - x) / 34) * smooth((99 - y) / 28)
            neck = smooth((x - 68) / 34) * smooth((108 - y) / 24)
            chest = smooth((x - 27) / 30) * smooth((97 - x) / 29) * smooth((91 - y) / 24)
            yy = round(y - tail * rear - head * neck - breath * chest)
            if 0 <= yy < SIZE:
                out.putpixel((x, y), cell.getpixel((x, yy)))
    return out


def main():
    original = Image.open(ARCHIVE / "processed/alaska-husky-atlas.png").convert("RGBA")
    runtime = Image.new("RGBA", (512, 640))
    manifest = json.loads((RUNTIME / "atlas.json").read_text())
    frames = manifest["frames"]
    cells = {}
    for name, value in tuple(frames.items()):
        if value["frame"]["y"] >= original.height:
            del frames[name]
            continue
        x, y = value["frame"]["x"], value["frame"]["y"]
        cells[name] = cell = despill(original.crop((x, y, x + SIZE, y + SIZE)))
        runtime.paste(cell, (x, y))
    for index, (name, (source, tail, head, breath)) in enumerate({
        "idle/1": ("idle/0", -5, -2, -1),
        "sniff/1": ("sniff/0", -3, 4, 1),
        "stop-watch/1": ("stop-watch/0", 3, -2, -1),
        "celebrate/1": ("celebrate/0", -6, 2, -1),
    }.items()):
        x, y = index * SIZE, 512
        cells[name] = cell = shifted_pose(cells[source], tail=tail, head=head, breath=breath)
        frames[name] = {"frame": {"x": x, "y": y, "w": SIZE, "h": SIZE}}
        assert cell.tobytes() != cells[source].tobytes()
        runtime.paste(cell, (x, y))
    for name, cell in cells.items():
        box = cell.getbbox()
        assert box and box[0] >= 3 and box[1] >= 3 and box[2] <= 125 and box[3] == 112, (name, box)
        assert set(cell_data(cell.getchannel("A"))) == {0, 255}
        assert len(set(cell_data(cell))) <= 32, name
    manifest["meta"]["size"]["h"] = runtime.height
    runtime.save(RUNTIME / "atlas.png", optimize=True)
    text = json.dumps(manifest, indent=2)
    text = re.sub(
        r'\{\s*"frame": \{\s*"x": (\d+),\s*"y": (\d+),\s*"w": (\d+),\s*"h": (\d+)\s*\}\s*\}',
        r'{ "frame": { "x": \1, "y": \2, "w": \3, "h": \4 } }', text,
    )
    text = re.sub(
        r'\{\s*"w": (\d+),\s*"h": (\d+)\s*\}', r'{ "w": \1, "h": \2 }', text,
    )
    text = re.sub(
        r'\{\s*"x": (0\.5),\s*"y": (0\.875)\s*\}', r'{ "x": \1, "y": \2 }', text,
    )
    (RUNTIME / "atlas.json").write_text(text + "\n")

    preview = Image.new("RGBA", (512, SIZE))
    for i, name in enumerate(("idle/0", "sniff/1", "search-trot/0", "celebrate/1")):
        preview.paste(cells[name], (i * SIZE, 0))
    preview.save(RUNTIME / "preview.png", optimize=True)
    record_path = ARCHIVE / "validation.json"
    record = json.loads(record_path.read_text())
    record["runtimeFrameGrid"] = dict(columns=4, rows=5, frameWidth=SIZE, frameHeight=SIZE)
    for path in (RUNTIME / "atlas.png", RUNTIME / "atlas.json", RUNTIME / "preview.png"):
        record["sha256"][str(path.relative_to(BASE))] = hashlib.sha256(path.read_bytes()).hexdigest()
    record_path.write_text(json.dumps(record, indent=2) + "\n")


if __name__ == "__main__":
    main()
