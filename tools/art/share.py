#!/usr/bin/env python3
"""The two pictures that a link to the game shows, at the root of the repo.
  share.py card <png>   share.jpg, 1200x630, from the picture `card` of the browser test "the card of a link"
  share.py icon         icon.png, 180x180, Babbo's portrait on the night of the game"""
import sys
from PIL import Image, ImageDraw, ImageFilter

NIGHT, LIGHT = (11, 16, 38), (74, 62, 118)

def card(src):
    Image.open(src).convert('RGB').resize((1200, 630), Image.LANCZOS).save('share.jpg', quality=88, optimize=True, progressive=True)

def icon(n=180, k=4):
    out = Image.new('RGB', (n * k, n * k), NIGHT)
    glow = Image.new('L', out.size, 0)
    ImageDraw.Draw(glow).ellipse([n * k * 0.1, n * k * 0.02, n * k * 0.9, n * k * 0.82], fill=255)
    out.paste(LIGHT, mask=glow.filter(ImageFilter.GaussianBlur(n * k * 0.12)))
    face = Image.open('assets/babbo-face.webp').convert('RGBA').resize((n * k, n * k), Image.LANCZOS)
    out.paste(face, (0, 0), face) # iOS rounds the corners by itself, and wants no transparent ones
    out.resize((n, n), Image.LANCZOS).save('icon.png', optimize=True)

if __name__ == '__main__':
    card(sys.argv[2]) if sys.argv[1] == 'card' else icon()
