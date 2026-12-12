#!/usr/bin/env python3
"""v35 — patch the self-hosted Clash Display fonts.

The bundled woff2 files carry the display face's native space glyph, which is
only 0.14–0.18em wide. In body/heading sizes on the web that reads as GLUED
words ("ShippedE-Shop&", "FrontendDeveloper"). This script widens the space
advance to 0.26em (260/1000 upem — in line with Satoshi's 0.277em) in every
Clash Display weight, rewriting the woff2 in place. Everything else in the
binary (glyphs, kerning, features) is untouched.

Idempotent: running twice keeps the space at 260.
"""
from fontTools.ttLib import TTFont
import os, sys

FDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "fonts")
TARGET_ADVANCE = 260  # 0.26em at upem=1000

def main():
    changed = 0
    for fname in sorted(os.listdir(FDIR)):
        if not (fname.startswith("clash-display") and fname.endswith(".woff2")):
            continue
        path = os.path.join(FDIR, fname)
        font = TTFont(path)
        upem = font["head"].unitsPerEm
        if upem != 1000:
            TARGET = round(TARGET_ADVANCE * upem / 1000)
        else:
            TARGET = TARGET_ADVANCE
        cmap = font.getBestCmap()
        space_glyph = cmap.get(0x20)
        if not space_glyph:
            print(f"{fname}: no space glyph, skipped")
            continue
        hmtx = font["hmtx"]
        old = hmtx[space_glyph][0]
        if old == TARGET:
            print(f"{fname}: space already {TARGET} — no change")
            continue
        # widen the space advance; also patch any variable-glyph entry safely
        hmtx[space_glyph] = (TARGET, hmtx[space_glyph][1])
        # hmtx variations (HVAR) may override advances — drop HVAR so the
        # static table wins (Clash Display here is static-instance fonts)
        if "HVAR" in font:
            del font["HVAR"]
            print(f"{fname}: dropped HVAR table")
        if "VVAR" in font:
            del font["VVAR"]
        font.flavor = "woff2"
        font.save(path)
        # verify
        font2 = TTFont(path)
        new = font2["hmtx"][space_glyph][0]
        status = "OK" if new == TARGET else "MISMATCH"
        print(f"{fname}: space {old} -> {new} ({new/upem:.3f}em) [{status}]")
        changed += 1 if status == "OK" else 0
    print(f"done — {changed} font(s) patched")

if __name__ == "__main__":
    sys.exit(main())
