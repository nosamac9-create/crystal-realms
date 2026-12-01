"""Honeyvale — the great hive that anchors every Pattern Gardens district.

Stacked hexagonal drums of comb on a terraced base, with cell openings,
landing galleries, trellis buttresses and a glowing crown. Original
geometry, built from primitives in code.
"""
import math

from _kit import Build

b = Build()
W, D, C, L = 'Hive_Wax', 'Hive_Wood', 'Hive_Cell', 'Hive_Leaf'
HEX = math.pi / 6                                   # flat-topped hexagons


def hex_ring(radius, count, z, r_cell, depth, mat, a_off=0.0):
    """A ring of hexagonal cell mouths set into a drum wall."""
    for i in range(count):
        a = a_off + i / count * math.tau
        b.tube(r_cell, r_cell, depth, seg=6, a0=HEX,
               x=math.cos(a) * radius, y=math.sin(a) * radius, z=z,
               rot=(math.pi / 2, 0, a), mat=mat)


# --- terraced base ----------------------------------------------------
for i, (r, h) in enumerate(((13.0, 0.8), (11.4, 0.8), (10.0, 0.8))):
    b.tube(r, r, h, seg=6, a0=HEX, z=0.4 + i * 0.8, mat=W if i else D)

# --- stacked comb drums ------------------------------------------------
Z = 2.4
drums = ((8.6, 7.4, 5.0), (7.6, 6.4, 4.4), (6.6, 5.2, 4.0), (5.4, 3.8, 3.4), (4.0, 2.2, 2.8))
for i, (r0, r1, h) in enumerate(drums):
    b.tube(r0, r1, h, seg=6, a0=HEX, z=Z + h / 2, mat=W)
    # cell mouths, two rows per drum, offset like real comb
    hex_ring((r0 + r1) / 2 * 0.99, 6, Z + h * 0.32, 0.72, 0.5, C)
    hex_ring((r0 + r1) / 2 * 0.99, 6, Z + h * 0.68, 0.72, 0.5, C, a_off=math.pi / 6)
    # landing gallery: a thin hex shelf with a rail
    gz = Z + h
    b.tube(r1 + 1.5, r1 + 1.5, 0.28, seg=6, a0=HEX, z=gz + 0.14, mat=D)
    for k in range(6):
        a = k / 6 * math.tau + HEX
        b.tube(0.1, 0.1, 0.9, seg=5,
               x=math.cos(a) * (r1 + 1.35), y=math.sin(a) * (r1 + 1.35), z=gz + 0.7, mat=D)
    b.ring(r1 + 1.35, 0.08, seg=18, ring_seg=5, z=gz + 1.1, mat=D)
    Z = gz + 0.28

# --- crown: six comb petals and a glowing apex -------------------------
for i in range(6):
    a = i / 6 * math.tau + HEX
    b.prism([(-1.5, 0.0), (1.5, 0.0), (0.9, 2.6), (-0.9, 2.6)], 0.4,
            math.cos(a) * 1.9, math.sin(a) * 1.9, Z + 1.6,
            rot=(math.pi / 2 - 0.5, 0, a + math.pi / 2), mat=W)
b.tube(2.0, 0.0, 2.6, seg=6, a0=HEX, z=Z + 2.4, mat=W)
b.tube(0.0, 1.0, 1.4, seg=6, a0=HEX, z=Z + 4.2, mat=C)
b.tube(0.12, 0.12, 1.6, seg=5, z=Z + 5.6, mat=D)

# --- trellis buttresses: lattice legs leaning into the base ------------
for i in range(6):
    a = i / 6 * math.tau + HEX
    cx, cy = math.cos(a), math.sin(a)
    for off in (-0.9, 0.9):
        ox, oy = -cy * off, cx * off
        b.box(0.26, 0.26, 12.0, cx * 11.6 + ox, cy * 11.6 + oy, 6.0,
              rot=(0, 0.17 * 0, a), mat=D)
    for k in range(5):
        b.box(2.2, 0.2, 0.2, cx * 11.6, cy * 11.6, 1.6 + k * 2.4, rot=(0, 0, a), mat=D)
    # climbing growth on every other trellis
    if i % 2 == 0:
        for k in range(6):
            b.tube(0.5, 0.36, 0.5, seg=6, a0=HEX,
                   x=cx * 11.5, y=cy * 11.5, z=2.2 + k * 2.0,
                   rot=(math.pi / 2, 0, a), mat=L)

# --- honey spouts: three taps pouring into basins ----------------------
for i in range(3):
    a = i / 3 * math.tau + 0.4
    cx, cy = math.cos(a) * 9.2, math.sin(a) * 9.2
    b.tube(0.42, 0.42, 1.6, seg=8, x=cx, y=cy, z=4.6, rot=(math.pi / 2 - 0.9, 0, a), mat=D)
    b.tube(0.22, 0.22, 3.4, seg=6, x=cx + math.cos(a) * 0.9, y=cy + math.sin(a) * 0.9, z=2.6, mat=C)
    b.tube(1.5, 1.2, 0.7, seg=6, a0=HEX, x=cx + math.cos(a) * 0.9, y=cy + math.sin(a) * 0.9, z=0.95, mat=W)
    b.tube(1.2, 1.2, 0.18, seg=6, a0=HEX, x=cx + math.cos(a) * 0.9, y=cy + math.sin(a) * 0.9, z=1.2, mat=C)

b.save('honeyvale-hive', colours={
    W: (0.92, 0.66, 0.24),
    D: (0.32, 0.24, 0.14),
    C: (0.28, 0.88, 0.80),
    L: (0.22, 0.60, 0.44),
})
