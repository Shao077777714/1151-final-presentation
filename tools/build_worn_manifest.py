"""Read generated atlases and write placement data; never alter image pixels."""
from collections import deque
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "site/assets/worn-travelers"


def skin_parts(image, bounds):
    pixels = image.load()
    left, top, right, bottom = map(round, bounds)
    points = set()
    for y in range(max(0, top), min(image.height, bottom)):
        for x in range(max(0, left), min(image.width, right)):
            r, g, b, a = pixels[x, y]
            if a > 128 and r > 145 and g > 95 and b > 60 and r > g * 1.08 and 1.1 < g / b < 1.7 and b / r > .40:
                points.add((x, y))
    found = []
    while points:
        first = points.pop()
        queue, part = deque([first]), [first]
        while queue:
            x, y = queue.popleft()
            for neighbor in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
                if neighbor in points:
                    points.remove(neighbor)
                    queue.append(neighbor)
                    part.append(neighbor)
        if len(part) >= 12:
            found.append((sum(p[0] for p in part) / len(part), sum(p[1] for p in part) / len(part), len(part)))
    return found


def column_regions(image, column):
    left, right = round(column * image.width / 3), round((column+1) * image.width / 3)
    alpha = image.getchannel("A").crop((left, 0, right, image.height))
    pixels = alpha.load()
    spans, start = [], None
    for y in range(image.height + 1):
        occupied = y < image.height and sum(pixels[x, y] > 32 for x in range(alpha.width)) >= 4
        if occupied and start is None:
            start = y
        if not occupied and start is not None:
            spans.append((start, y))
            start = None
    major = [s for s in spans if s[1] - s[0] > image.height / 5 * .4]
    assert len(major) == 5, (column, major)
    groups = [[span] for span in major]
    for span in spans:
        if span in major:
            continue
        distance = lambda m: max(m[0] - span[1], span[0] - m[1], 0)
        index = min(range(5), key=lambda i: distance(major[i]))
        if distance(major[index]) < image.height / 5 * .20:
            groups[index].append(span)
    regions = []
    for body, group in zip(major, groups):
        top = max(0, min(s[0] for s in group) - 2)
        bottom = min(image.height, max(s[1] for s in group) + 2)
        box = alpha.crop((0, top, alpha.width, bottom)).point(lambda a: 255 if a > 32 else 0).getbbox()
        assert box is not None
        x0, y0, x1, y1 = box
        crop = [left + max(0, x0-2), top + max(0, y0-2), min(alpha.width, x1+2)-max(0, x0-2), min(bottom-top, y1+2)-max(0, y0-2)]
        feet_y = body[1] - 1
        foot_xs = [left+x for y in range(feet_y-3, feet_y+1) for x in range(alpha.width) if pixels[x, y] > 128]
        feet_x = (min(foot_xs) + max(foot_xs)) / 2
        regions.append({"crop": crop, "feet": (feet_x, feet_y), "body": body, "column": (left, right)})
    return regions


def atlas_frames(image):
    columns = [column_regions(image, column) for column in range(3)]
    rows, diagnostics = [], []
    cell_h = image.height / 5
    for row in range(5):
        front = columns[0][row]
        x0, x1 = front["column"]
        foot_x, foot_y = front["feet"]
        top, bottom = front["body"]
        candidates = skin_parts(image, (x0+(x1-x0)*.30, top, x0+(x1-x0)*.70, foot_y-cell_h*.25))
        candidates = [p for p in candidates if p[2] >= 30]
        assert candidates, (row, "missing face")
        face = min(candidates, key=lambda p: abs(p[1]-(foot_y-cell_h*.55)) + abs(p[0]-(x0+x1)/2)*.15 - min(p[2], 1000)*.005)
        scale = 43.5 / (foot_y-face[1])
        assert .14 < scale < .40, (row, face, scale)
        # Keep all viewpoints on the same body scale, including wide hats/lanterns.
        for column in range(3):
            region = columns[column][row]
            sx, sy, sw, sh = region["crop"]
            fx, fy = region["feet"]
            scale = min(scale, 25/max(fx-sx, sx+sw-fx), 98/max(1, fy-sy))
        frames = []
        for column in range(3):
            region = columns[column][row]
            sx, sy, sw, sh = region["crop"]
            fx, fy = region["feet"]
            dx, dy = 26-fx*scale+sx*scale, 99-fy*scale+sy*scale
            cx0, cx1 = region["column"]
            expected = (fx+13/scale, fy-26.5/scale)
            hands = skin_parts(image, (cx0+(cx1-cx0)*.56, fy-cell_h*.42, cx0+(cx1-cx0)*.91, fy-cell_h*.12))
            hand = min(hands, key=lambda p: abs(p[0]-expected[0])*.7 + abs(p[1]-expected[1])) if hands else (*expected, 0)
            grip = (26+(hand[0]-fx)*scale, 99+(hand[1]-fy)*scale)
            frame = {"crop": [sx, sy, sw, sh], "draw": [round(dx, 4), round(dy, 4), round(sw*scale, 4), round(sh*scale, 4)], "hand": [round(v, 4) for v in grip]}
            assert -1 < dx and dx+sw*scale < 53 and -1 < dy and dy+sh*scale < 105, frame
            frames.append(frame)
        rows.append(frames)
        diagnostics.append({"row": row, "face": [round(v, 2) for v in face], "scale": round(scale, 4)})
    return rows, diagnostics


def main():
    generation = json.loads((ART / "generation.json").read_text(encoding="utf-8"))
    data = {"accessories": {id: [group, row] for group, ids in generation["groups"].items() for row, id in enumerate(ids)}, "atlases": {}}
    diagnostics = {}
    for key, asset in generation["assets"].items():
        image = Image.open(ART / asset["file"]).convert("RGBA")
        assert image.getchannel("A").getextrema() == (0, 255), key
        frames, diagnostics[key] = atlas_frames(image)
        data["atlases"][key] = {"src": "./assets/worn-travelers/"+asset["file"], "size": list(image.size), "frames": frames}
        print(key, "scale", [d["scale"] for d in diagnostics[key]], flush=True)
    assert len(data["accessories"]) == 25 and len(data["atlases"]) == 15
    (ROOT / "site/worn-traveler-data.js").write_text("// Generated placement data; rebuild with tools/build_worn_manifest.py.\nconst WORN_TRAVELER_ART = "+json.dumps(data, ensure_ascii=False, separators=(",", ":"))+";\n", encoding="utf-8")
    (ART / "calibration.json").write_text(json.dumps(diagnostics, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print("Calibrated 225 complete-character sprites across all 25 accessories and 3 outfits.")


if __name__ == "__main__":
    main()
