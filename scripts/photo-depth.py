"""How near each part of a photograph is, for the dots in the photo globe.

    python scripts/photo-depth.py        (needs: pip install torch transformers pillow)

Run it after `npm run photos` has added photographs. Depth Anything V2 Small
(Apache-2.0) guesses the depth; only the result ships: one sheet, a square cell
per photo (white is near), and the order of the cells. A photo that is not on
the sheet still works, its dots just lie flat.
"""
import json
import math
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForDepthEstimation

MODEL = "depth-anything/Depth-Anything-V2-Small-hf"
CELL = 128
root = Path(__file__).resolve().parent.parent
photos = [p["id"] for p in json.loads((root / "lib/photos.manifest.json").read_text("utf8"))["photos"] if not p.get("hidden") and p.get("local")]

processor = AutoImageProcessor.from_pretrained(MODEL)
model = AutoModelForDepthEstimation.from_pretrained(MODEL).eval()
cells = math.ceil(math.sqrt(len(photos)))
sheet = Image.new("L", (cells * CELL, cells * CELL), 128)
for i, photo in enumerate(photos):
    image = Image.open(root / f"public/photos/t/{photo}.webp").convert("RGB")
    with torch.no_grad():
        depth = model(**processor(images=image, return_tensors="pt")).predicted_depth[0].numpy()
    low, high = np.percentile(depth, [2, 98])
    depth = np.clip((depth - low) / max(high - low, 1e-6), 0, 1)
    tile = Image.fromarray((depth * 255).astype("uint8")).resize((CELL, CELL), Image.LANCZOS)
    sheet.paste(tile, ((i % cells) * CELL, (i // cells) * CELL))
sheet.save(root / "public/photos/depth.webp", quality=60, method=6)
(root / "lib/photos.depth.json").write_text(json.dumps({"cells": cells, "ids": photos}) + "\n", "utf8")
print(f"{len(photos)} photographs, {(root / 'public/photos/depth.webp').stat().st_size // 1024} KB")
