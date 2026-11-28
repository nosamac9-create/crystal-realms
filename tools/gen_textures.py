"""Procedurally generates the project's own textures (no photos, no AI image generation):
snow, plaster, palm frond, the 4-cell flower atlas, and the painterly terrain ground
set (grass, lush grass, soil, rock, cobble, sand, cracked earth + matching normals).
Everything is tileable and written straight into public/assets/env/.
Run: python3 tools/gen_textures.py"""
import numpy as np, math, os
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'public/assets/env') + '/'; rng = np.random.default_rng(7)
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

# =====================================================================
# Painterly terrain ground set
# ---------------------------------------------------------------------
# The ground used to be photo-scanned, which fought the stylized kits: real
# dirt grain reads as noise next to hand-painted roof tiles. These are built
# from tileable value noise instead, and go through `paint()`, which posterises
# luminance into a few broad tonal bands and softens the steps — the trick that
# makes it read as brushwork rather than as a photograph or as flat noise.
# Palettes are matched to the kit colours in src/engine/kit.js THEMES.
# =====================================================================
G = 1024  # colour + normal resolution for every ground layer

def vnoise(n, cx, cy, seed=0):
    """Tileable value noise: a cx-by-cy lattice of random values interpolated with
    a quintic fade. Done by hand rather than with Image.resize because PIL clamps
    at the image border instead of wrapping, which leaves a visible seam line
    where the texture repeats across the terrain."""
    r = np.random.default_rng(seed)
    g = r.random((cy, cx))
    u = np.arange(n, dtype=np.float32) / n * cx
    v = np.arange(n, dtype=np.float32) / n * cy
    x0 = np.floor(u).astype(np.int32); y0 = np.floor(v).astype(np.int32)
    fx = u - x0; fy = v - y0
    x0 %= cx; y0 %= cy; x1 = (x0 + 1) % cx; y1 = (y0 + 1) % cy
    fade = lambda t: t * t * t * (t * (t * 6 - 15) + 10)          # C2-continuous
    sx = fade(fx)[None, :]; sy = fade(fy)[:, None]
    top = g[np.ix_(y0, x0)] + (g[np.ix_(y0, x1)] - g[np.ix_(y0, x0)]) * sx
    bot = g[np.ix_(y1, x0)] + (g[np.ix_(y1, x1)] - g[np.ix_(y1, x0)]) * sx
    return (top + (bot - top) * sy).astype(np.float32)

def blur_wrap(a, radius):
    """Gaussian blur that wraps around the edges — PIL's clamps, which would undo
    the tileability of everything it touches."""
    n = a.shape[0]; pad = int(radius * 3) + 1
    t = np.pad(a, pad, mode='wrap')
    im = Image.fromarray((np.clip(t, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(im, np.float32)[pad:pad + n, pad:pad + n] / 255

def fbm2(n, cx, cy, octaves=5, seed=0, gain=0.5):
    """Anisotropic fbm — cx != cy gives the directional streaking that grass and
    sand ripples need."""
    acc = np.zeros((n, n), np.float32); amp = 1.0; tot = 0.0
    for o in range(octaves):
        acc += amp * vnoise(n, cx * 2 ** o, cy * 2 ** o, seed + o * 101)
        tot += amp; amp *= gain
    return acc / tot

def warp(n, field_fn, cx, cy, strength, seed=0):
    """Domain warp: push sample coordinates around with low-frequency noise so
    blotches get the irregular, hand-placed feel of painted texture."""
    wx = (vnoise(n, cx, cy, seed + 7) - 0.5) * strength
    wy = (vnoise(n, cx, cy, seed + 13) - 0.5) * strength
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    sx = np.mod(xx + wx * n, n).astype(np.int32); sy = np.mod(yy + wy * n, n).astype(np.int32)
    return field_fn[sy, sx]

def cells(n, k, seed=0, jitter=0.85):
    """Tileable Worley/cellular noise over a k-by-k grid. Returns (F1, F2, id):
    distance to the nearest site, to the second nearest, and the nearest site's
    id, all in cell units. Only the pixel's own cell plus its 8 neighbours are
    tested, so this stays fast at 1024, and cell indices wrap modulo k.

    Mortar/crack lines live where F2-F1 is near zero (equidistant from two
    sites = a cell boundary). F1 alone peaks at boundaries but also dips to zero
    at every site, so using it for cracks puts a blob at each cell centre."""
    r = np.random.default_rng(seed)
    px = (np.arange(k)[None, :] + 0.5 + (r.random((k, k)) - 0.5) * jitter) / k
    py = (np.arange(k)[:, None] + 0.5 + (r.random((k, k)) - 0.5) * jitter) / k
    u = (np.arange(n, dtype=np.float32) + 0.5) / n
    ux, uy = np.meshgrid(u, u)
    ix = np.floor(ux * k).astype(np.int32); iy = np.floor(uy * k).astype(np.int32)
    f1 = np.full((n, n), 9.0, np.float32); f2 = np.full((n, n), 9.0, np.float32)
    bid = np.zeros((n, n), np.int32)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            cxi = np.mod(ix + ox, k); cyi = np.mod(iy + oy, k)
            # unwrapped site position, so distance is measured across the seam too
            sx = px[cyi, cxi] + np.floor_divide(ix + ox, k)
            sy = py[cyi, cxi] + np.floor_divide(iy + oy, k)
            d = np.hypot(ux - sx, uy - sy)
            closer = d < f1
            f2 = np.where(closer, f1, np.minimum(f2, d))
            bid = np.where(closer, cyi * k + cxi, bid)
            f1 = np.where(closer, d, f1)
    return f1 * k, f2 * k, bid

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def edges(f1, f2, width):
    """1.0 on a cell boundary, falling to 0 inside the cell."""
    return 1.0 - smoothstep(0.0, width, f2 - f1)

def paint(lum, ramp, bands=5, soften=1.6):
    """Posterise luminance into `bands` tonal steps, blur the steps away, then
    look the result up in a colour ramp. This is what gives the painted feel."""
    q = np.floor(np.clip(lum, 0, 0.999) * bands) / (bands - 1)
    q = blur_wrap(q, soften)
    q = np.clip(q * 0.72 + np.clip(lum, 0, 1) * 0.28, 0, 1)  # keep some continuous tone
    stops = np.array([c for _, c in ramp], np.float32) / 255
    pos = np.array([p for p, _ in ramp], np.float32)
    return np.stack([np.interp(q, pos, stops[:, i]) for i in range(3)], -1)

def save_rgb(a, name, q=92):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(OUT + name, quality=q)

def save_normal(h, name, strength=3.0, q=94):
    """Normals come from the same height field as the colour, so lighting agrees
    with what the texture looks like. 4:4:4 JPEG keeps the X/Y channels clean."""
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    nx, ny, nz = -gx * strength * h.shape[0] / 256, -gy * strength * h.shape[0] / 256, np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    img = Image.fromarray((np.stack([nx / l, ny / l, nz / l], -1) * 127.5 + 127.5).astype(np.uint8))
    img.save(OUT + name, quality=q, subsampling=0)

# ---- grass: clumps of blades, warm yellow-green highlights in the tufts ------
def grass(seed, ramp, streak=(10, 30), clump=8, flecks=0.35, out=('grass.jpg', None)):
    cl = warp(G, fbm2(G, clump, clump, 5, seed), 5, 5, 0.06, seed)        # tuft clusters
    bl = fbm2(G, streak[0], streak[1], 4, seed + 40)                      # blade streaks
    lum = np.clip(cl * 0.62 + bl * 0.38, 0, 1)
    lum = np.clip((lum - 0.5) * 1.25 + 0.5, 0, 1)
    col = paint(lum, ramp, bands=6, soften=1.4)
    # a few brighter dry blades, scattered not uniform, to break up the field
    fl = (vnoise(G, 160, 420, seed + 71) > 0.90) * (cl > 0.45)
    col = np.clip(col + fl[..., None] * np.array([0.10, 0.09, 0.02]) * flecks, 0, 1)
    save_rgb(col, out[0])
    if out[1]: save_normal(cl * 0.6 + bl * 0.4, out[1], 1.1)

grass(3, [(0.0, (46, 72, 38)), (0.35, (74, 108, 50)), (0.62, (104, 140, 58)), (0.82, (140, 170, 74)), (1.0, (178, 198, 104))],
      streak=(10, 30), clump=8, out=('grass.jpg', 'grass_n.jpg'))
grass(11, [(0.0, (34, 66, 44)), (0.35, (52, 96, 56)), (0.62, (78, 128, 66)), (0.85, (112, 158, 82)), (1.0, (150, 186, 106))],
      streak=(12, 26), clump=6, flecks=0.2, out=('grass2.jpg', None))

# ---- soil: warm earth, soft pebbles, no photographic grain ------------------
d_cl = warp(G, fbm2(G, 7, 7, 5, 21), 4, 4, 0.05, 21)
p1, p2, _ = cells(G, 42, 23)
pebble = smoothstep(0.55, 0.0, p1) * 0.5                 # small rounded grit, low contrast
d_h = np.clip(d_cl * 0.82 + pebble * 0.18, 0, 1)
save_rgb(paint(np.clip(d_cl * 0.86 + pebble * 0.28, 0, 1),
               [(0.0, (56, 40, 30)), (0.35, (86, 62, 44)), (0.65, (118, 88, 62)), (0.85, (146, 114, 84)), (1.0, (172, 142, 108))],
               bands=5, soften=1.5), 'dirt.jpg')
save_normal(d_h, 'dirt_n.jpg', 1.6)

# ---- rock: broad stylized facets with a few sharp cracks -------------------
# Few, broad facets (k=4) so this reads as a cliff face rather than as paving,
# plus horizontal strata — the main thing that separates rock from cobble here.
r_f1, r_f2, r_id = cells(G, 4, 31, jitter=1.0)
plate = (np.sin(r_id.astype(np.float32) * 12.9898) * 0.5 + 0.5)            # per-facet tone
facet = smoothstep(1.3, 0.0, r_f1)
crack = edges(r_f1, r_f2, 0.05)                                            # tighter, sharper seams
strata = fbm2(G, 3, 16, 4, 37)                                             # bedding layers
r_lum = np.clip(0.22 + facet * 0.24 + plate * 0.20 + strata * 0.30
                + fbm2(G, 14, 14, 5, 33) * 0.14 - crack * 0.40, 0, 1)
save_rgb(paint(r_lum, [(0.0, (48, 46, 44)), (0.3, (86, 84, 80)), (0.6, (124, 121, 114)), (0.85, (158, 154, 146)), (1.0, (188, 184, 176))],
               bands=5, soften=1.2), 'rock.jpg')
save_normal(np.clip(facet * 0.55 + strata * 0.35 - crack * 0.7, 0, 1), 'rock_n.jpg', 2.0)

# ---- cobble: hand-laid rounded stones, moss in the gaps --------------------
c_f1, c_f2, c_id = cells(G, 9, 5, jitter=0.9)
gap = edges(c_f1, c_f2, 0.30)                                               # mortar joints
body = 1.0 - gap
dome = np.sqrt(np.clip(body, 0, 1)) * smoothstep(1.5, 0.1, c_f1)            # rounded stone top
tone = (np.sin(c_id.astype(np.float32) * 78.233) * 0.5 + 0.5)               # per-stone colour
c_lum = np.clip(0.18 + dome * 0.46 + tone * 0.30 + fbm2(G, 20, 20, 4, 51) * 0.12 - gap * 0.62, 0, 1)
col = paint(c_lum, [(0.0, (52, 50, 46)), (0.3, (104, 98, 88)), (0.6, (146, 138, 124)), (0.85, (182, 172, 154)), (1.0, (206, 196, 178))],
            bands=5, soften=1.1)
moss = np.clip(gap * fbm2(G, 9, 9, 4, 61) * 1.6, 0, 1)                      # moss only in the joints
col = np.clip(col * (1 - moss[..., None] * 0.75) + moss[..., None] * 0.75 * np.array([0.30, 0.40, 0.22]), 0, 1)
save_rgb(col, 'cobble.jpg')
save_normal(np.clip(dome * 0.9 - gap * 0.7, 0, 1), 'cobble_n.jpg', 1.8)

# ---- sand: long wind ripples, soft and bright ------------------------------
# ripples are warped so they meander like wind rows instead of running straight
# Gentle, mostly-isotropic dunes. A strong warp here produced blotches that read
# as stains rather than as wind rows, so the ripples stay subtle and unwarped.
rip = fbm2(G, 8, 22, 4, 71)
s_lum = np.clip(rip * 0.42 + fbm2(G, 6, 6, 4, 73) * 0.58, 0, 1)
s_lum = np.clip((s_lum - 0.5) * 0.55 + 0.60, 0, 1)                          # low contrast
save_rgb(paint(s_lum, [(0.0, (150, 118, 84)), (0.35, (186, 154, 112)), (0.65, (212, 182, 138)), (0.85, (231, 205, 162)), (1.0, (244, 224, 186))],
               bands=6, soften=1.8), 'sand.jpg')

# ---- cracked earth: dry polygons with raised dusty plates -----------------
k_f1, k_f2, k_id = cells(G, 11, 91, jitter=0.95)
seam = edges(k_f1, k_f2, 0.10)                                              # dry cracks between plates
plates = smoothstep(1.3, 0.1, k_f1)                                         # plate curls up at its rim
k_lum = np.clip(0.30 + plates * 0.34 + (np.sin(k_id.astype(np.float32) * 43.17) * 0.5 + 0.5) * 0.22
                + fbm2(G, 14, 14, 4, 93) * 0.18 - seam * 0.66, 0, 1)
save_rgb(paint(k_lum, [(0.0, (74, 48, 34)), (0.3, (126, 88, 60)), (0.6, (168, 126, 90)), (0.85, (198, 158, 116)), (1.0, (220, 186, 144))],
               bands=5, soften=1.2), 'cracked.jpg')

print('painterly ground set written:', ', '.join(sorted(
    f for f in os.listdir(OUT) if f in {'grass.jpg', 'grass2.jpg', 'grass_n.jpg', 'dirt.jpg', 'dirt_n.jpg',
                                        'rock.jpg', 'rock_n.jpg', 'cobble.jpg', 'cobble_n.jpg', 'sand.jpg', 'cracked.jpg'})))
