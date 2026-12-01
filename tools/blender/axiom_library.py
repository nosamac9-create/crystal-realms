"""Axiom — the great library that anchors every Arcane Library district.

A domed rotunda on a stepped stylobate, ringed by columns, with two flanking
book towers, an arched entrance and a gilded lantern. Original geometry,
built from primitives in code.
"""
import math

from _kit import Build

b = Build()
S, G, W, D = 'Axiom_Stone', 'Axiom_Gold', 'Axiom_Window', 'Axiom_Wood'


def dome(r, h, z0, bands=6, mat=S):
    """A faceted dome: stacked frusta following a quarter-circle profile."""
    for i in range(bands):
        t0, t1 = i / bands, (i + 1) / bands
        r0, r1 = r * math.cos(t0 * math.pi / 2), r * math.cos(t1 * math.pi / 2)
        z_0, z_1 = h * math.sin(t0 * math.pi / 2), h * math.sin(t1 * math.pi / 2)
        b.tube(r0, r1, z_1 - z_0, seg=16, z=z0 + (z_0 + z_1) / 2, mat=mat, caps=(i == bands - 1))


# --- stylobate: three steps ------------------------------------------
for i, (r, h) in enumerate(((13.2, 0.6), (12.4, 0.6), (11.6, 0.6))):
    b.tube(r, r, h, seg=20, z=0.3 + i * 0.6, mat=S)

# --- drum wall --------------------------------------------------------
DRUM_Z, DRUM_H = 1.8, 11.0
b.tube(8.6, 8.6, DRUM_H, seg=20, z=DRUM_Z + DRUM_H / 2, mat=S)

# --- peristyle: a ring of columns ------------------------------------
COLS = 16
for i in range(COLS):
    a = i / COLS * math.tau
    cx, cy = math.cos(a) * 10.4, math.sin(a) * 10.4
    b.tube(0.72, 0.72, 0.5, seg=10, x=cx, y=cy, z=DRUM_Z + 0.25, mat=S)          # base
    b.tube(0.58, 0.52, 9.4, seg=10, x=cx, y=cy, z=DRUM_Z + 5.2, mat=S)           # shaft
    b.tube(0.56, 0.84, 0.7, seg=10, x=cx, y=cy, z=DRUM_Z + 10.2, mat=S)          # capital
    b.box(1.9, 1.9, 0.3, cx, cy, DRUM_Z + 10.7, rot=(0, 0, a), mat=G)            # abacus

# --- entablature and cornice -----------------------------------------
b.tube(11.3, 11.3, 1.0, seg=20, z=DRUM_Z + 11.4, mat=S)
b.ring(11.4, 0.22, seg=28, ring_seg=6, z=DRUM_Z + 11.0, mat=G)
b.tube(11.9, 11.0, 0.5, seg=20, z=DRUM_Z + 12.1, mat=G)

# --- clerestory: tall arched windows round the drum -------------------
for i in range(10):
    a = i / 10 * math.tau + math.pi / 10
    cx, cy = math.cos(a) * 8.64, math.sin(a) * 8.64
    b.box(1.5, 0.22, 4.6, cx, cy, DRUM_Z + 7.4, rot=(0, 0, a), mat=W)
    b.box(1.9, 0.3, 0.26, cx, cy, DRUM_Z + 9.9, rot=(0, 0, a), mat=G)
    b.box(1.9, 0.3, 0.26, cx, cy, DRUM_Z + 4.9, rot=(0, 0, a), mat=G)

# --- dome, ribs and gilded lantern ------------------------------------
DOME_Z = DRUM_Z + 12.4
dome(9.0, 6.4, DOME_Z, bands=6, mat=S)
for i in range(12):
    a = i / 12 * math.tau
    for k in range(5):
        t = (k + 0.5) / 5
        rr = 9.0 * math.cos(t * math.pi / 2 * 0.92)
        zz = 6.4 * math.sin(t * math.pi / 2 * 0.92)
        b.box(0.34, 0.9, 0.34, math.cos(a) * rr, math.sin(a) * rr, DOME_Z + zz, rot=(0, 0, a), mat=G)
LANT_Z = DOME_Z + 6.3
b.tube(2.3, 2.3, 0.4, seg=12, z=LANT_Z, mat=G)
for i in range(8):
    a = i / 8 * math.tau
    b.tube(0.22, 0.22, 2.6, seg=6, x=math.cos(a) * 1.9, y=math.sin(a) * 1.9, z=LANT_Z + 1.5, mat=G)
b.tube(1.7, 1.7, 2.4, seg=8, z=LANT_Z + 1.5, mat=W)
b.tube(2.4, 0.0, 2.2, seg=8, z=LANT_Z + 3.8, mat=G)
b.tube(0.14, 0.14, 1.6, seg=6, z=LANT_Z + 5.6, mat=G)
b.tube(0.0, 0.5, 0.9, seg=8, z=LANT_Z + 6.6, mat=W)

# --- grand entrance on +X ---------------------------------------------
b.box(5.2, 7.4, 9.0, 11.6, 0.0, 4.5, mat=S)
b.box(0.6, 4.6, 6.4, 14.1, 0.0, 3.2, mat=W)                       # the doorway's warm light
b.box(5.8, 8.2, 0.7, 11.6, 0.0, 9.35, mat=G)                      # pediment band
b.prism([(-4.1, 0.0), (4.1, 0.0), (0.0, 2.6)], 0.9, 11.6, 0.0, 10.9,
        rot=(math.pi / 2, 0, math.pi / 2), mat=S)                 # pediment
for sy in (-1, 1):
    b.tube(0.8, 0.8, 0.55, seg=10, x=13.4, y=sy * 2.9, z=0.3, mat=S)
    b.tube(0.64, 0.58, 8.0, seg=10, x=13.4, y=sy * 2.9, z=4.6, mat=S)
    b.tube(0.62, 0.9, 0.7, seg=10, x=13.4, y=sy * 2.9, z=8.9, mat=S)
for k in range(5):                                                 # steps down to the road
    b.box(1.0, 9.0 - k * 0.6, 0.34, 14.6 + k * 1.0, 0.0, 1.6 - k * 0.34, mat=S)

# --- flanking book towers ---------------------------------------------
for sy in (-1, 1):
    tx, ty = -5.5, sy * 11.6
    b.box(6.4, 6.4, 1.0, tx, ty, 0.5, mat=S)
    b.box(5.4, 5.4, 15.0, tx, ty, 8.2, mat=S)
    for f in range(4):
        for face_a in (0.0, math.pi / 2, math.pi, 3 * math.pi / 2):
            nx, ny = math.cos(face_a), math.sin(face_a)
            b.box(1.0, 0.2, 1.8, tx + nx * 2.72, ty + ny * 2.72, 4.0 + f * 3.4,
                  rot=(0, 0, face_a), mat=W)
    b.box(6.2, 6.2, 0.6, tx, ty, 16.0, mat=G)
    b.tube(4.4, 0.0, 4.2, seg=4, x=tx, y=ty, z=18.4, a0=math.pi / 4, mat=D)
    b.tube(0.12, 0.12, 1.8, seg=5, x=tx, y=ty, z=21.2, mat=G)
    # a buttress tying the tower back to the drum
    b.box(5.6, 1.2, 7.0, tx + 3.4, ty - sy * 2.2, 5.0, rot=(0, 0, sy * 0.5), mat=S)

# --- reading balcony on -X --------------------------------------------
b.box(5.0, 11.0, 0.6, -11.6, 0.0, 6.2, mat=S)
for k in range(-4, 5):
    b.tube(0.14, 0.14, 1.1, seg=5, x=-13.6, y=k * 1.3, z=7.05, mat=G)
b.box(0.16, 11.0, 0.16, -13.6, 0.0, 7.6, mat=G)
for sy in (-1, 1):
    b.box(1.0, 1.0, 6.2, -12.6, sy * 5.0, 3.1, mat=S)

b.save('axiom-library', colours={
    S: (0.78, 0.72, 0.58),
    G: (0.86, 0.68, 0.26),
    W: (1.00, 0.85, 0.48),
    D: (0.42, 0.26, 0.14),
})
