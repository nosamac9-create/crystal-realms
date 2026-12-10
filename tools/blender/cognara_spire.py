"""Cognara — the floating crystal spire at the heart of every Cognara district.

A faceted stone island with a pointed keel, a twisted spire of four crystal
segments and a tip, five smaller crystals round the base and three rings that
orbit it. Original geometry, built from primitives in code; the game
re-materials it at runtime.

The spire was first modelled by hand-run script in Blender. This file is the
same shape written down, so it can be rebuilt like the other five landmarks.
"""
import math

from _kit import Build

b = Build()
S, T, C = 'Cognara_Stone', 'Cognara_Trim', 'Cognara_Crystal'

# The game expects the model centred on its own bounding box, so every
# height below is measured from the island top and shifted down by this.
CENTRE_Y = 0.157
CENTRE_Z = 5.672
UP = math.pi / 2          # first corner points along +Y, as in the original


def place(z):
    return {'y': -CENTRE_Y, 'z': z - CENTRE_Z}


# --- the island: a nine-sided slab with a keel tapering to a point -----
b.tube(5.2, 5.2, 1.1, seg=9, a0=UP, mat=S, **place(0.55))
b.tube(4.9, 0.0, 5.0, seg=9, a0=-UP, rot=(math.pi, 0, 0), mat=S, **place(-2.4))

# --- the spire: four stacked segments, each narrower and turned --------
height = 1.1
for radius, tall, twist in ((2.5, 4.2, 0.0), (2.0, 3.6, 0.5), (1.5, 3.0, 1.0), (1.0, 2.4, 1.5)):
    b.tube(radius, radius * 0.62, tall, seg=6, a0=UP + twist, mat=C, **place(height + tall / 2))
    height += tall * 0.92
b.tube(0.62, 0.0, 3.0, seg=6, a0=UP, mat=C, **place(height + 1.5))

# --- five leaning crystals round the base -------------------------------
for i in range(5):
    a = i / 5 * math.tau + 0.4
    tall = 2.4 + (i % 3) * 0.9
    lean = (math.radians(12 * math.cos(a)), math.radians(12 * math.sin(a)), a)
    b.tube(0.55, 0.0, tall, seg=6, a0=UP, rot=lean, mat=C,
           x=math.cos(a) * 3.5, y=math.sin(a) * 3.5 - CENTRE_Y,
           z=1.4 + (i % 3) * 0.45 - CENTRE_Z)

# --- three tilted rings orbiting the spire ------------------------------
for radius, z, tilt in ((4.2, 7.0, 0.18), (3.4, 11.0, -0.22), (2.4, 14.5, 0.3)):
    b.ring(radius, 0.14, seg=32, ring_seg=6, rot=(tilt, 0, 0), mat=T, **place(z))

b.save('cognara-spire', colours={
    S: (0.20, 0.17, 0.30),
    T: (0.78, 0.62, 0.95),
    C: (0.42, 0.18, 0.78),
})
