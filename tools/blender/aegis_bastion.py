"""Aegis Hold — the bastion watchtower that anchors every Secure Fortress district.

A battered stone keep with corner buttresses, a machicolated gallery, a
crenellated parapet, arrow slits and a warded gate. Original geometry, built
from primitives in code; the game re-materials it at runtime.
"""
import math

from _kit import Build

b = Build()
S, T, W, B = 'Aegis_Stone', 'Aegis_Trim', 'Aegis_Ward', 'Aegis_Banner'

# --- battered plinth: three stacked, shrinking octagons -------------
b.tube(8.4, 7.6, 1.2, seg=8, z=0.6, a0=math.pi / 8, mat=S)
b.tube(7.4, 6.8, 1.0, seg=8, z=1.7, a0=math.pi / 8, mat=S)
b.tube(6.8, 6.4, 0.5, seg=8, z=2.45, a0=math.pi / 8, mat=T)

# --- keep: square shaft with a slight batter ------------------------
KEEP_H = 13.0
b.box(9.0, 9.0, KEEP_H, z=2.7 + KEEP_H / 2, mat=S)
# corner buttresses, stepped
for sx in (-1, 1):
    for sy in (-1, 1):
        b.box(2.2, 2.2, KEEP_H * 0.74, sx * 4.3, sy * 4.3, 2.7 + KEEP_H * 0.37, mat=S)
        b.box(1.5, 1.5, 1.0, sx * 4.3, sy * 4.3, 2.7 + KEEP_H * 0.74 + 0.5, mat=T)

# --- arrow slits: two rows per face, cut as shallow warded insets ----
for face in range(4):
    a = face * math.pi / 2
    nx, ny = math.cos(a), math.sin(a)
    for row, h in enumerate((7.0, 11.4)):
        for k in (-1, 1):
            # offset sideways along the wall
            ox, oy = -ny * k * 2.2, nx * k * 2.2
            b.box(0.5, 0.26, 2.0, nx * 4.55 + ox, ny * 4.55 + oy, h, rot=(0, 0, a), mat=W)
            b.box(1.1, 0.18, 2.7, nx * 4.5 + ox, ny * 4.5 + oy, h, rot=(0, 0, a), mat=T)

# --- machicolated gallery: corbels then an overhanging band ---------
GAL = 2.7 + KEEP_H
for face in range(4):
    a = face * math.pi / 2
    nx, ny = math.cos(a), math.sin(a)
    for k in range(-4, 5):
        ox, oy = -ny * k * 1.1, nx * k * 1.1
        b.box(0.7, 1.4, 0.8, nx * 4.9 + ox, ny * 4.9 + oy, GAL - 0.5, rot=(0, 0, a), mat=T)
b.box(11.0, 11.0, 1.1, z=GAL + 0.55, mat=S)

# --- crenellated parapet -------------------------------------------
PAR = GAL + 1.1
for face in range(4):
    a = face * math.pi / 2
    nx, ny = math.cos(a), math.sin(a)
    for k in range(-4, 5):
        if k % 2:
            continue
        ox, oy = -ny * k * 1.25, nx * k * 1.25
        b.box(1.0, 0.8, 1.6, nx * 5.1 + ox, ny * 5.1 + oy, PAR + 0.8, rot=(0, 0, a), mat=S)
# inner wall walk
b.box(9.4, 9.4, 0.3, z=PAR + 0.15, mat=T)

# --- inner turret and spire ----------------------------------------
b.tube(2.9, 2.6, 4.2, seg=8, z=PAR + 2.1, a0=math.pi / 8, mat=S)
b.ring(2.9, 0.16, seg=20, ring_seg=6, z=PAR + 3.9, mat=T)
b.tube(3.1, 0.0, 4.0, seg=8, z=PAR + 6.2, a0=math.pi / 8, mat=T)
b.tube(0.22, 0.22, 3.0, seg=6, z=PAR + 9.5, mat=T)
# watch brazier at the tip — the fortress's "we are awake" signal
b.tube(0.0, 0.8, 1.1, seg=8, z=PAR + 11.4, mat=W)

# --- banners down two faces ----------------------------------------
for a in (0.0, math.pi):
    nx, ny = math.cos(a), math.sin(a)
    b.box(3.2, 0.12, 7.0, nx * 4.62, ny * 4.62, 11.0, rot=(0, 0, a), mat=B)
    b.box(3.6, 0.3, 0.3, nx * 4.62, ny * 4.62, 14.6, rot=(0, 0, a), mat=T)
    # pennant tail
    b.prism([(-1.6, 0.0), (1.6, 0.0), (0.0, -1.7)], 0.1,
            nx * 4.62, ny * 4.62, 7.4, rot=(math.pi / 2, 0, a), mat=B)

# --- warded gate on the +X face -------------------------------------
b.box(4.6, 1.2, 6.2, 4.6, 0.0, 5.8, mat=S)
b.box(3.2, 0.5, 4.6, 5.3, 0.0, 5.0, mat=W)          # the ward curtain itself
b.ring(1.5, 0.18, seg=18, ring_seg=6, x=5.45, z=8.6, rot=(math.pi / 2, 0, 0), mat=T)
b.ring(0.9, 0.12, seg=14, ring_seg=6, x=5.5, z=8.6, rot=(math.pi / 2, 0, 0), mat=W)
# shield boss above the gate
b.prism([(-1.5, 1.4), (1.5, 1.4), (1.5, -0.4), (0.0, -1.8), (-1.5, -0.4)], 0.5,
        5.1, 0.0, 11.4, rot=(math.pi / 2, 0, 0), mat=T)

b.save('aegis-bastion', colours={
    S: (0.22, 0.23, 0.27),
    T: (0.52, 0.55, 0.58),
    W: (0.78, 0.22, 0.22),
    B: (0.62, 0.14, 0.15),
})
