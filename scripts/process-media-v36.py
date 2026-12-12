"""v36 — crop the Windows taskbar off the SMS desktop captures.

All six public/screenshots/sms-*.webp are 1024x576 full-desktop screenshots;
the bottom ~40px is the Windows taskbar (search box, tray icons, clock) which
read as clutter inside the project card's 16:9 frame and made a live client
product look like a random screenshot. Crop to 1024x534 — the app's own dark
title bar stays (it is part of the product), the OS chrome goes.

Idempotent: re-running on already-cropped files is a no-op (height check).
"""
from PIL import Image
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "public" / "screenshots"
CROP = 42  # taskbar strip height in px (1024x576 -> 1024x534)

for p in sorted(D.glob("sms-*.webp")):
    im = Image.open(p)
    if im.height <= 576 - CROP:
        print(f"skip {p.name}: already cropped ({im.width}x{im.height})")
        continue
    out = im.crop((0, 0, im.width, im.height - CROP))
    out.save(p, "WEBP", quality=82, method=6)
    print(f"{p.name}: {im.width}x{im.height} -> {out.width}x{out.height}")
