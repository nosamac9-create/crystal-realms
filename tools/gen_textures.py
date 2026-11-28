"""Procedurally generates the project's own textures (no photos, no AI image generation):
snow, snow normal, plaster, plaster normal, palm frond and the 4-cell flower atlas.
Run: python3 tools/gen_textures.py  -> writes into public/assets/env/"""
import numpy as np, math
from PIL import Image, ImageDraw, ImageFilter
OUT = 'public/assets/env/'; rng = np.random.default_rng(7)
def fbm(n, octaves=5, seed=1):
    r = np.random.default_rng(seed); acc = np.zeros((n, n)); amp = 1.0; tot = 0
    for o in range(octaves):
        s = 4 * 2 ** o; g = r.random((s + 1, s + 1)); g[-1, :] = g[0, :]; g[:, -1] = g[:, 0]  # tileable lattice
        img = Image.fromarray((g * 255).astype(np.uint8)).resize((n + n // s, n + n // s), Image.BICUBIC).crop((0, 0, n, n))
        acc += amp * np.asarray(img, np.float32) / 255; tot += amp; amp *= 0.5
    return acc / tot
def normal_from(h, strength=4.0):
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    nx, ny, nz = -gx * strength, -gy * strength, np.ones_like(h); l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return Image.fromarray((np.stack([nx / l, ny / l, nz / l], -1) * 127.5 + 127.5).astype(np.uint8))
# snow
h = fbm(1024, 6, 3); sparkle = (rng.random((1024, 1024)) > 0.9985) * 0.25
c = np.stack([0.9 + h * 0.08, 0.93 + h * 0.06, 0.98 + h * 0.02], -1) + sparkle[..., None]
Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(OUT + 'snow.jpg', quality=88)
normal_from(fbm(512, 6, 4), 3.0).save(OUT + 'snow_n.jpg', quality=90)
# plaster
h = fbm(1024, 6, 11); c = np.stack([0.86 + h * 0.08, 0.81 + h * 0.08, 0.7 + h * 0.08], -1)
Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(OUT + 'plaster.jpg', quality=88)
normal_from(fbm(512, 6, 12), 5.0).save(OUT + 'plaster_n.jpg', quality=90)
# palm frond: central rachis with angled leaflets, alpha
im = Image.new('RGBA', (256, 1024), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
for i in range(110):
    t = i / 110; y = 20 + t * 990; L = 118 * math.sin(math.pi * min(1, t * 1.05)) ** 0.8
    for s in (-1, 1):
        g = int(110 + 60 * (1 - t)); d.line([(128, y), (128 + s * L, y - 40 - 20 * t)], fill=(40, g, 30, 255), width=3)
d.line([(128, 0), (128, 1024)], fill=(140, 120, 70, 255), width=7)
im.filter(ImageFilter.SMOOTH).save(OUT + 'palm_frond.png')
# flowers atlas (4 cells: white, yellow, blue, pink)
im = Image.new('RGBA', (1024, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
for k, (pc, cc) in enumerate([((245, 245, 240), (240, 190, 40)), ((240, 200, 50), (220, 120, 30)), ((100, 130, 220), (250, 240, 200)), ((220, 110, 160), (250, 220, 90))]):
    cx = k * 256 + 128; d.line([(cx, 256), (cx, 110)], fill=(60, 120, 40, 255), width=5); d.polygon([(cx, 200), (cx - 26, 170), (cx - 4, 186)], fill=(70, 140, 50, 255))
    for a in range(6):
        ang = a / 6 * math.tau; px, py = cx + math.cos(ang) * 22, 92 + math.sin(ang) * 34
        d.ellipse([px - 16, py - 26, px + 16, py + 26], fill=pc + (255,))
    d.ellipse([cx - 13, 79, cx + 13, 105], fill=cc + (255,))
im.save(OUT + 'flowers.png')
print('textures written')
