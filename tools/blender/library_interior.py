"""Props for the walk-in course library.

Every prop is its own object in one file, built from boxes, tubes and prisms.
The game loads the file, gives each material its realm colour and places the
props in the room (src/scenes/library.js). No AI model generation.

Each prop stands on the floor at the origin. Its front faces -Y in Blender,
which is +Z in the game. Wall props (bookshelf, door, window, banner) have
their back on the Y = 0 plane.
"""
import math
import random

from _kit import Build, clear_scene, export_glb

WOOD, DARK, BRASS, IRON = 'Lib_Wood', 'Lib_WoodDark', 'Lib_Brass', 'Lib_Iron'
PAPER, STONE, GLOBE = 'Lib_Paper', 'Lib_Stone', 'Lib_Globe'
SHADE, FLAME = 'Lib_Shade', 'Lib_Flame'
CLOTH, TRIM = 'Lib_Cloth', 'Lib_ClothTrim'
GLASS = ['Lib_GlassRealm', 'Lib_GlassAccent', 'Lib_GlassWarm']
BOOKS = ['Lib_BookRed', 'Lib_BookBlue', 'Lib_BookGreen', 'Lib_BookTan', 'Lib_BookPlum', 'Lib_BookRealm']

COLOURS = {
    WOOD: (0.45, 0.29, 0.16), DARK: (0.22, 0.13, 0.07), BRASS: (0.80, 0.62, 0.24), IRON: (0.10, 0.10, 0.11),
    PAPER: (0.90, 0.85, 0.72), STONE: (0.62, 0.58, 0.52), GLOBE: (0.55, 0.66, 0.60),
    SHADE: (0.55, 0.85, 1.0), FLAME: (1.0, 0.78, 0.38), CLOTH: (0.20, 0.35, 0.70), TRIM: (0.95, 0.70, 0.25),
    'Lib_GlassRealm': (0.30, 0.50, 0.90), 'Lib_GlassAccent': (0.95, 0.65, 0.25), 'Lib_GlassWarm': (1.0, 0.88, 0.60),
    'Lib_BookRed': (0.42, 0.12, 0.10), 'Lib_BookBlue': (0.12, 0.18, 0.34), 'Lib_BookGreen': (0.14, 0.26, 0.16),
    'Lib_BookTan': (0.52, 0.38, 0.20), 'Lib_BookPlum': (0.28, 0.12, 0.24), 'Lib_BookRealm': (0.20, 0.35, 0.70),
}

UP = (math.pi / 2, 0, 0)   # stands a prism outline up: outline Y becomes height, depth runs along Y


def turned(b, x, y, profile, mat, seg=10):
    """A lathe-turned post: profile is a list of (height, radius) from the floor up."""
    for (z0, r0), (z1, r1) in zip(profile, profile[1:]):
        b.tube(r0, r1, z1 - z0, seg=seg, x=x, y=y, z=(z0 + z1) / 2, mat=mat)


def half_disc(radius, steps=8):
    """Outline of the top half of a circle, for arches and fanlights."""
    return [(math.cos(math.pi * i / steps) * radius, math.sin(math.pi * i / steps) * radius) for i in range(steps + 1)]


def row_of_books(b, rng, x0, x1, shelf_z, depth_y, room):
    """Fill one shelf from x0 to x1 with books of different sizes and colours."""
    x = x0 + 0.02
    while x < x1 - 0.12:
        width = rng.uniform(0.055, 0.115)
        height = min(room - 0.05, rng.uniform(0.34, 0.50))
        depth = rng.uniform(0.28, 0.36)
        colour = rng.choice(BOOKS)
        if rng.random() < 0.08:
            # a gap with one book leaning into it
            b.box(width, depth, height, x + 0.11, depth_y, shelf_z + height / 2 - 0.01, rot=(0, 0.28, 0), mat=colour)
            x += 0.26
            continue
        b.box(width, depth, height, x + width / 2, depth_y, shelf_z + height / 2, mat=colour)
        if rng.random() < 0.3:
            b.box(width + 0.004, 0.012, 0.03, x + width / 2, depth_y - depth / 2, shelf_z + height * 0.78, mat=BRASS)
        x += width + 0.006


def bookshelf():
    """A tall two-bay bookcase, 3 m wide and 5 m high."""
    b, rng = Build(), random.Random(7)
    W, D, H = 3.0, 0.55, 5.0
    body = H - 0.62
    b.box(W + 0.16, D + 0.08, 0.32, y=-D / 2, z=0.16, mat=DARK)
    b.box(W, 0.05, body, 0, -0.025, 0.32 + body / 2, mat=DARK)
    for x in (-W / 2 + 0.06, 0.0, W / 2 - 0.06):
        b.box(0.12, D, body, x, -D / 2, 0.32 + body / 2, mat=WOOD)
    for x in (-W / 2 + 0.06, W / 2 - 0.06):
        b.box(0.16, 0.06, body, x, -D - 0.02, 0.32 + body / 2, mat=DARK)
    rows = 7
    step = body / rows
    for i in range(rows + 1):
        b.box(W - 0.12, D, 0.05, 0, -D / 2, 0.32 + i * step, mat=WOOD)
    for i in range(rows):
        shelf_z = 0.345 + i * step
        for x0, x1 in ((-W / 2 + 0.12, -0.06), (0.06, W / 2 - 0.12)):
            row_of_books(b, rng, x0, x1, shelf_z, -D / 2 + 0.02, step - 0.05)
    # cornice, pediment and a small stand for the chapter crystal
    b.box(W + 0.26, D + 0.16, 0.16, 0, -D / 2, H - 0.22, mat=DARK)
    b.box(W + 0.14, D + 0.10, 0.06, 0, -D / 2, H - 0.33, mat=BRASS)
    b.prism([(-1.35, 0), (1.35, 0), (0.9, 0.30), (0, 0.44), (-0.9, 0.30)], 0.22, 0, -D / 2, H - 0.14, rot=UP, mat=WOOD)
    b.tube(0.16, 0.12, 0.08, seg=8, y=-D / 2, z=H + 0.33, mat=BRASS)
    # brass plate that carries the chapter name
    b.box(0.62, 0.03, 0.2, 0, -D - 0.035, 1.95, mat=BRASS)
    b.box(0.54, 0.035, 0.13, 0, -D - 0.04, 1.95, mat=PAPER)
    return b


def ladder():
    """A rolling library ladder leaning on a bookcase whose front is at Y = 0."""
    b = Build()
    top, out = 4.3, 1.1
    lean = -math.atan2(out, top)
    length = math.hypot(top, out)
    for x in (-0.3, 0.3):
        b.box(0.07, 0.05, length, x, -out / 2, top / 2, rot=(lean, 0, 0), mat=WOOD)
        b.tube(0.09, 0.09, 0.05, seg=10, x=x, y=-out, z=0.09, rot=(0, math.pi / 2, 0), mat=IRON)
        b.box(0.05, 0.22, 0.05, x, 0.06, top - 0.02, mat=BRASS)
    for i in range(11):
        t = 0.08 + i * 0.085
        b.box(0.6, 0.11, 0.035, 0, -out * (1 - t), top * t, rot=(lean, 0, 0), mat=DARK)
    b.tube(0.02, 0.02, 3.0, seg=6, y=0.16, z=top - 0.02, rot=(0, math.pi / 2, 0), mat=BRASS)
    return b


def table_legs(b, half_x, half_y, height):
    profile = [(0, 0.05), (0.06, 0.07), (0.12, 0.045), (height * 0.55, 0.06), (height * 0.8, 0.04), (height, 0.07)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            turned(b, sx * half_x, sy * half_y, profile, DARK)


def reading_table():
    """A long reading table with a realm-coloured writing surface."""
    b = Build()
    L, W, H = 2.6, 1.1, 0.78
    table_legs(b, L / 2 - 0.14, W / 2 - 0.14, H - 0.07)
    b.box(L - 0.2, W - 0.2, 0.12, z=H - 0.13, mat=DARK)
    b.box(L, W, 0.07, z=H - 0.035, mat=WOOD)
    b.box(L - 0.5, W - 0.4, 0.012, z=H + 0.004, mat=CLOTH)
    b.box(L - 0.44, W - 0.34, 0.008, z=H + 0.001, mat=BRASS)
    b.box(L - 0.5, 0.06, 0.06, z=0.16, mat=DARK)
    return b


def bench():
    b = Build()
    L = 2.2
    for x in (-L / 2 + 0.2, L / 2 - 0.2):
        b.box(0.08, 0.34, 0.42, x, 0, 0.21, mat=DARK)
        b.box(0.12, 0.42, 0.05, x, 0, 0.025, mat=DARK)
    b.box(L - 0.5, 0.05, 0.08, z=0.2, mat=DARK)
    b.box(L, 0.4, 0.05, z=0.445, mat=WOOD)
    b.box(L - 0.12, 0.32, 0.05, z=0.495, mat=CLOTH)
    return b


def chair():
    """A study chair. Its back is toward +Y."""
    b = Build()
    for sx in (-1, 1):
        b.box(0.05, 0.05, 0.46, sx * 0.2, -0.2, 0.23, mat=DARK)
        b.box(0.05, 0.05, 1.05, sx * 0.2, 0.2, 0.525, rot=(-0.06, 0, 0), mat=DARK)
    b.box(0.48, 0.48, 0.05, z=0.47, mat=WOOD)
    b.box(0.42, 0.42, 0.04, z=0.51, mat=CLOTH)
    for z in (0.72, 0.88):
        b.box(0.4, 0.03, 0.09, 0, 0.225, z, mat=WOOD)
    b.box(0.46, 0.04, 0.1, 0, 0.24, 1.03, mat=DARK)
    return b


def table_lamp():
    """A brass reading lamp with a glowing glass shade."""
    b = Build()
    turned(b, 0, 0, [(0, 0.13), (0.03, 0.11), (0.05, 0.03), (0.2, 0.022), (0.24, 0.04), (0.28, 0.018), (0.44, 0.018)], BRASS)
    b.tube(0.22, 0.09, 0.17, seg=12, z=0.50, mat=SHADE, caps=False)
    b.tube(0.09, 0.03, 0.03, seg=12, z=0.60, mat=BRASS)
    b.tube(0.05, 0.05, 0.08, seg=8, z=0.46, mat=FLAME)
    return b


def lectern():
    """The Tutor Guide's lectern: an eight-sided column with an open book."""
    b = Build()
    b.tube(0.52, 0.50, 0.08, seg=8, z=0.04, mat=DARK)
    b.tube(0.40, 0.36, 0.08, seg=8, z=0.12, mat=WOOD)
    turned(b, 0, 0, [(0.16, 0.20), (0.26, 0.13), (0.62, 0.11), (0.70, 0.15), (0.74, 0.11), (0.98, 0.13), (1.06, 0.24)], WOOD, seg=8)
    b.ring(0.14, 0.025, seg=12, ring_seg=5, z=0.70, mat=BRASS)
    tilt = (-0.42, 0, 0)
    b.box(0.86, 0.62, 0.05, 0, 0, 1.14, rot=tilt, mat=DARK)
    b.box(0.86, 0.04, 0.07, 0, 0.28, 1.06, rot=tilt, mat=BRASS)
    b.box(0.66, 0.46, 0.03, 0, 0.01, 1.178, rot=tilt, mat='Lib_BookRealm')
    for sx in (-1, 1):
        b.box(0.30, 0.42, 0.035, sx * 0.155, 0.012, 1.205, rot=(tilt[0], sx * 0.07, 0), mat=PAPER)
    b.box(0.03, 0.5, 0.008, 0.04, -0.02, 1.226, rot=tilt, mat=TRIM)
    # a realm gem set in the front of the column
    b.prism([(0, -0.09), (0.055, 0), (0, 0.09), (-0.055, 0)], 0.04, 0, -0.135, 0.86, rot=UP, mat=SHADE)
    return b


def study_desk():
    """A writing desk with drawers, pigeonholes, an open notebook, ink and scrolls."""
    b = Build()
    L, W, H = 1.9, 0.85, 0.78
    for sx in (-1, 1):
        b.box(0.46, W - 0.1, H - 0.07, sx * (L / 2 - 0.26), 0, (H - 0.07) / 2, mat=WOOD)
        for k in range(3):
            z = 0.16 + k * 0.21
            b.box(0.38, 0.02, 0.17, sx * (L / 2 - 0.26), -W / 2 + 0.045, z, mat=DARK)
            b.tube(0.018, 0.018, 0.03, seg=6, x=sx * (L / 2 - 0.26), y=-W / 2 + 0.025, z=z, rot=UP, mat=BRASS)
    b.box(L, W, 0.07, z=H - 0.035, mat=DARK)
    b.box(L - 0.7, W - 0.36, 0.01, 0, -0.08, H + 0.004, mat=CLOTH)
    # hutch with pigeonholes at the back
    b.box(L, 0.05, 0.62, 0, W / 2 - 0.025, H + 0.31, mat=DARK)
    b.box(L, 0.26, 0.04, 0, W / 2 - 0.13, H + 0.6, mat=WOOD)
    b.box(L, 0.26, 0.03, 0, W / 2 - 0.13, H + 0.3, mat=WOOD)
    for i in range(6):
        b.box(0.03, 0.26, 0.6, -L / 2 + 0.015 + i * (L - 0.03) / 5, W / 2 - 0.13, H + 0.3, mat=WOOD)
    rng = random.Random(3)
    for i in range(5):
        x0 = -L / 2 + 0.05 + i * (L - 0.03) / 5
        if i % 2 == 0:
            for k in range(3):
                b.tube(0.035, 0.035, 0.24, seg=6, x=x0 + 0.08 + k * 0.09, y=W / 2 - 0.13, z=H + 0.36 + (k % 2) * 0.06, rot=UP, mat=PAPER)
        else:
            row_of_books(b, rng, x0, x0 + 0.34, H + 0.015, W / 2 - 0.13, 0.27)
    # open notebook, inkwell with a quill, and a candle
    for sx in (-1, 1):
        b.box(0.2, 0.28, 0.02, sx * 0.105, -0.1, H + 0.02, rot=(0, sx * 0.06, 0), mat=PAPER)
    b.box(0.44, 0.3, 0.012, 0, -0.1, H + 0.008, mat='Lib_BookRealm')
    b.tube(0.045, 0.035, 0.06, seg=8, x=0.42, y=0.02, z=H + 0.03, mat=IRON)
    b.box(0.012, 0.012, 0.34, 0.45, 0.02, H + 0.2, rot=(0.25, 0.3, 0), mat=PAPER)
    b.box(0.05, 0.004, 0.2, 0.47, 0.035, H + 0.27, rot=(0.25, 0.3, 0), mat=PAPER)
    b.tube(0.07, 0.05, 0.02, seg=8, x=-0.5, y=0.0, z=H + 0.01, mat=BRASS)
    b.tube(0.022, 0.022, 0.16, seg=8, x=-0.5, y=0.0, z=H + 0.1, mat=PAPER)
    b.tube(0.022, 0.0, 0.07, seg=6, x=-0.5, y=0.0, z=H + 0.215, mat=FLAME)
    return b


def chandelier():
    """An iron ring of candles round a crystal. The origin is where it meets the ceiling."""
    b = Build()
    drop, radius = 1.9, 0.95
    b.tube(0.1, 0.06, 0.08, seg=8, z=-0.04, mat=IRON)
    b.tube(0.018, 0.018, drop - 0.7, seg=6, z=-(drop - 0.7) / 2, mat=IRON)
    b.tube(0.09, 0.13, 0.14, seg=8, z=-(drop - 0.7), mat=BRASS)
    b.ring(radius, 0.035, seg=24, ring_seg=6, z=-drop, mat=IRON)
    b.ring(radius * 0.5, 0.025, seg=16, ring_seg=6, z=-drop + 0.02, mat=BRASS)
    for i in range(8):
        a = i / 8 * math.tau
        cx, cy = math.cos(a) * radius, math.sin(a) * radius
        if i % 2 == 0:
            reach = math.hypot(radius, 0.7)
            b.box(0.02, 0.02, reach, cx / 2, cy / 2, -drop + 0.35, rot=(0, -math.atan2(radius, 0.7), a), mat=IRON)
            b.box(radius, 0.03, 0.03, cx / 2, cy / 2, -drop, rot=(0, 0, a), mat=IRON)
        b.tube(0.07, 0.04, 0.04, seg=8, x=cx, y=cy, z=-drop + 0.05, mat=BRASS)
        b.tube(0.025, 0.025, 0.16, seg=6, x=cx, y=cy, z=-drop + 0.15, mat=PAPER)
        b.tube(0.03, 0.0, 0.09, seg=6, x=cx, y=cy, z=-drop + 0.275, mat=FLAME)
    b.tube(0.0, 0.16, 0.2, seg=6, z=-drop - 0.02, mat=SHADE, caps=False)
    b.tube(0.16, 0.0, 0.36, seg=6, z=-drop - 0.30, mat=SHADE, caps=False)
    return b


def banner():
    """A hanging realm banner with a swallowtail end. The origin is its pole on the wall."""
    b = Build()
    W, L, notch = 1.1, 2.7, 0.36
    b.tube(0.03, 0.03, W + 0.3, seg=8, y=-0.1, rot=(0, math.pi / 2, 0), mat=BRASS)
    for sx in (-1, 1):
        b.tube(0.055, 0.0, 0.1, seg=6, x=sx * (W / 2 + 0.2), y=-0.1, rot=(0, sx * math.pi / 2, 0), mat=BRASS)
        b.box(0.03, 0.12, 0.03, sx * (W / 2 + 0.08), -0.05, 0, mat=IRON)
        half = [(0, 0), (sx * W / 2, 0), (sx * W / 2, -L), (0, -L + notch)]
        b.prism(half[::-1] if sx > 0 else half, 0.02, 0, -0.1, 0, rot=UP, mat=CLOTH)
        b.box(0.07, 0.024, L - 0.05, sx * (W / 2 - 0.05), -0.1, -L / 2, mat=TRIM)
    b.box(W, 0.026, 0.1, 0, -0.1, -0.12, mat=TRIM)
    b.prism([(0, -0.34), (0.22, 0), (0, 0.34), (-0.22, 0)], 0.03, 0, -0.115, -1.05, rot=UP, mat=TRIM)
    b.prism([(0, -0.2), (0.13, 0), (0, 0.2), (-0.13, 0)], 0.034, 0, -0.12, -1.05, rot=UP, mat=SHADE)
    return b


def book_stack():
    b, rng = Build(), random.Random(11)
    z = 0.0
    for i in range(4):
        thick = rng.uniform(0.04, 0.07)
        b.box(0.34, 0.24, thick, 0, 0, z + thick / 2, rot=(0, 0, rng.uniform(-0.4, 0.4)), mat=BOOKS[(i * 2) % len(BOOKS)])
        b.box(0.32, 0.22, thick * 0.7, 0.012, 0, z + thick / 2, rot=(0, 0, 0), mat=PAPER)
        z += thick
    for sx in (-1, 1):
        b.box(0.17, 0.24, 0.02, 0.5 + sx * 0.09, 0, 0.02, rot=(0, sx * 0.08, 0.3), mat=PAPER)
    b.box(0.38, 0.26, 0.012, 0.5, 0, 0.006, rot=(0, 0, 0.3), mat='Lib_BookGreen')
    return b


def globe():
    """A standing globe: a ball of stacked bands in a brass ring on three legs."""
    b = Build()
    for i in range(3):
        a = i / 3 * math.tau
        b.box(0.05, 0.05, 0.75, math.cos(a) * 0.17, math.sin(a) * 0.17, 0.36, rot=(math.sin(a) * 0.4, -math.cos(a) * 0.4, 0), mat=DARK)
    b.tube(0.14, 0.14, 0.04, seg=8, z=0.72, mat=DARK)
    b.tube(0.03, 0.03, 0.2, seg=6, z=0.82, mat=BRASS)
    centre, radius, bands = 1.3, 0.4, 8
    for i in range(bands):
        t0, t1 = -math.pi / 2 + math.pi * i / bands, -math.pi / 2 + math.pi * (i + 1) / bands
        b.tube(math.cos(t0) * radius, math.cos(t1) * radius, (math.sin(t1) - math.sin(t0)) * radius, seg=14,
               z=centre + (math.sin(t0) + math.sin(t1)) / 2 * radius, mat=GLOBE if i % 2 else PAPER, caps=False)
    b.ring(radius + 0.04, 0.018, seg=20, ring_seg=5, z=centre, rot=(math.pi / 2, 0, 0.3), mat=BRASS)
    b.ring(radius + 0.06, 0.02, seg=20, ring_seg=5, z=centre, mat=BRASS)
    return b


def dais():
    """The low two-step platform under the lectern."""
    b = Build()
    b.tube(2.5, 2.5, 0.16, seg=8, z=0.08, a0=math.pi / 8, mat=DARK)
    b.tube(2.0, 2.0, 0.16, seg=8, z=0.24, a0=math.pi / 8, mat=WOOD)
    b.ring(2.0, 0.03, seg=8, ring_seg=4, z=0.32, rot=(0, 0, math.pi / 8), mat=BRASS)
    return b


def arch_stones(b, radius, centre_z, depth, y, count=9, mat=STONE):
    for i in range(count):
        a = math.pi * (i + 0.5) / count
        b.box(0.42, depth, math.pi * (radius + 0.2) / count + 0.03, math.cos(a) * (radius + 0.2), y, centre_z + math.sin(a) * (radius + 0.2),
              rot=(0, -a, 0), mat=mat)


def library_door():
    """The library doorway: a stone arch, double doors, a fanlight and two lanterns."""
    b = Build()
    half, spring, depth = 1.1, 2.3, 0.9
    y = -depth / 2 + 0.55
    for sx in (-1, 1):
        b.box(0.46, depth, spring, sx * (half + 0.23), y, spring / 2, mat=STONE)
        b.box(0.58, depth + 0.1, 0.2, sx * (half + 0.23), y, 0.1, mat=STONE)
        b.box(0.56, depth + 0.08, 0.16, sx * (half + 0.23), y, spring, mat=STONE)
        # door leaf with iron bands and a ring handle
        b.box(half - 0.02, 0.1, spring, sx * half / 2, 0.1, spring / 2, mat=WOOD)
        for z in (0.5, 1.3, 2.0):
            b.box(half - 0.06, 0.03, 0.08, sx * half / 2, 0.04, z, mat=IRON)
        b.ring(0.09, 0.016, seg=10, ring_seg=5, x=sx * 0.16, y=0.03, z=1.15, rot=(math.pi / 2, 0, 0), mat=BRASS)
        # lantern on a bracket
        lx = sx * (half + 0.75)
        b.box(0.5, 0.05, 0.05, sx * (half + 0.6), -0.1, 2.55, mat=IRON)
        b.tube(0.02, 0.02, 0.2, seg=5, x=lx, y=-0.1, z=2.43, mat=IRON)
        b.tube(0.1, 0.13, 0.3, seg=6, x=lx, y=-0.1, z=2.18, mat=SHADE, caps=False)
        b.tube(0.15, 0.03, 0.1, seg=6, x=lx, y=-0.1, z=2.38, mat=IRON)
        b.tube(0.13, 0.1, 0.05, seg=6, x=lx, y=-0.1, z=2.01, mat=IRON)
    arch_stones(b, half, spring, depth, y)
    b.box(0.5, depth + 0.12, 0.56, 0, y, spring + half + 0.28, mat=STONE)
    b.prism(half_disc(half), 0.06, 0, 0.12, spring, rot=UP, mat='Lib_GlassWarm')
    for i in range(1, 4):
        a = math.pi * i / 4
        b.box(0.05, 0.08, half, math.cos(a) * half / 2, 0.1, spring + math.sin(a) * half / 2, rot=(0, math.pi / 2 - a, 0), mat=DARK)
    b.box(half * 2, 0.12, 0.08, 0, 0.1, spring, mat=DARK)
    # open-book emblem on the keystone
    for sx in (-1, 1):
        b.box(0.17, 0.03, 0.22, sx * 0.09, y - depth / 2 - 0.07, spring + half + 0.3, rot=(0, sx * 0.25, 0), mat=BRASS)
    return b


def library_porch():
    """The stone porch the door sits in outside, so it stands clear of any realm's wall."""
    b = Build()
    # the block goes 2 m below the floor so it never floats on sloping ground
    b.box(4.2, 1.5, 7.0, 0, 0.87, 1.5, mat=STONE)
    b.box(4.6, 1.8, 0.22, 0, 0.8, 5.11, mat=STONE)
    b.prism([(-2.5, 0), (2.5, 0), (0, 1.3)], 2.0, 0, 0.75, 5.22, rot=UP, mat=DARK)
    b.prism([(-1.9, 0), (1.9, 0), (0, 0.98)], 0.1, 0, -0.26, 5.3, rot=UP, mat=WOOD)
    b.tube(0.09, 0.0, 0.5, seg=6, y=0.75, z=6.72, mat=BRASS)
    return b


def library_steps():
    b = Build()
    b.box(3.6, 1.3, 0.14, 0, -0.65, 0.07, mat=STONE)
    b.box(3.0, 0.8, 0.14, 0, -0.4, 0.21, mat=STONE)
    b.box(3.6, 1.7, 2.0, 0, -0.45, -1.0, mat=STONE)
    return b


def tall_window():
    """A stained-glass window, 2.6 m wide, for the wall behind the lectern."""
    b = Build()
    half, spring = 1.3, 3.4
    cols, rows = 4, 6
    pane_w, pane_h = half * 2 / cols, spring / rows
    for i in range(cols):
        for k in range(rows):
            colour = GLASS[2] if (i + k) % 2 else GLASS[(i + k) // 2 % 2]
            b.box(pane_w - 0.05, 0.04, pane_h - 0.05, -half + pane_w * (i + 0.5), -0.03, pane_h * (k + 0.5), mat=colour)
    for i in range(cols + 1):
        b.box(0.07, 0.1, spring, -half + pane_w * i, -0.04, spring / 2, mat=DARK)
    for k in range(rows + 1):
        b.box(half * 2, 0.1, 0.07, 0, -0.04, pane_h * k, mat=DARK)
    # fan of panes in the arch
    fan = 6
    for i in range(fan):
        a0, a1 = math.pi * i / fan, math.pi * (i + 1) / fan
        outline = [(0, 0), (math.cos(a0) * half, math.sin(a0) * half), (math.cos(a1) * half, math.sin(a1) * half)]
        b.prism(outline, 0.04, 0, -0.01, spring, rot=UP, mat=GLASS[i % 3])
        b.box(0.06, 0.1, half, math.cos(a0) * half / 2, -0.04, spring + math.sin(a0) * half / 2, rot=(0, math.pi / 2 - a0, 0), mat=DARK)
    arch_stones(b, half, spring, 0.3, -0.05, count=11)
    for sx in (-1, 1):
        b.box(0.4, 0.3, spring, sx * (half + 0.2), -0.05, spring / 2, mat=STONE)
    b.box(half * 2 + 1.0, 0.44, 0.16, 0, -0.1, -0.08, mat=STONE)
    b.tube(0.2, 0.2, 0.06, seg=10, y=-0.06, z=spring, rot=UP, mat=BRASS)
    return b


PROPS = {
    'Bookshelf': bookshelf, 'Ladder': ladder, 'ReadingTable': reading_table, 'Bench': bench, 'Chair': chair,
    'TableLamp': table_lamp, 'Lectern': lectern, 'StudyDesk': study_desk, 'Chandelier': chandelier,
    'Banner': banner, 'BookStack': book_stack, 'Globe': globe, 'Dais': dais,
    'LibraryDoor': library_door, 'LibraryPorch': library_porch, 'LibrarySteps': library_steps, 'TallWindow': tall_window,
}

if __name__ == '__main__':
    clear_scene()
    for prop_name, make in PROPS.items():
        make().make_object(prop_name, COLOURS)
    export_glb('library-props')
