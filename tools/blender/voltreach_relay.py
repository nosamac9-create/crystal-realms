"""Voltreach — the relay tower that anchors every Network Citadel district.

A lattice mast on a cable-anchored platform, carrying a hub drum, a crown of
dish antennas and a signal beacon. Original geometry, built from primitives
in code.
"""
import math

from _kit import Build

b = Build()
S, M, C, P = 'Volt_Stone', 'Volt_Metal', 'Volt_Core', 'Volt_Panel'


def lattice(r, z0, z1, legs=4, rungs=9, thick=0.3, mat=M, taper=1.0):
    """A braced mast: tapering legs plus horizontal and diagonal bracing."""
    h = z1 - z0
    for i in range(legs):
        a = i / legs * math.tau + math.pi / legs
        r1 = r * taper
        # one leaning leg per corner, approximated by stacked segments
        steps = rungs
        for k in range(steps):
            t0, t1 = k / steps, (k + 1) / steps
            rr0, rr1 = r + (r1 - r) * t0, r + (r1 - r) * t1
            mx = (math.cos(a) * (rr0 + rr1) / 2)
            my = (math.sin(a) * (rr0 + rr1) / 2)
            b.box(thick, thick, h / steps + 0.1, mx, my, z0 + h * (t0 + t1) / 2, rot=(0, 0, a), mat=mat)
    for k in range(rungs + 1):
        t = k / rungs
        rr = r + (r * taper - r) * t
        for i in range(legs):
            a0 = i / legs * math.tau + math.pi / legs
            a1 = (i + 1) / legs * math.tau + math.pi / legs
            mx, my = (math.cos(a0) + math.cos(a1)) / 2 * rr, (math.sin(a0) + math.sin(a1)) / 2 * rr
            span = 2 * rr * math.sin(math.pi / legs)
            b.box(span, thick * 0.7, thick * 0.7, mx, my, z0 + h * t,
                  rot=(0, 0, (a0 + a1) / 2 + math.pi / 2), mat=mat)


def dish(radius, x, y, z, rot, mat_face=P, mat_back=M):
    """A parabolic dish, faceted: a shallow cone plus a rim and a feed horn."""
    b.tube(radius, radius * 0.25, radius * 0.42, seg=14, x=x, y=y, z=z, rot=rot, mat=mat_face)
    b.ring(radius, radius * 0.05, seg=18, ring_seg=5, x=x, y=y, z=z - 0.0, rot=rot, mat=mat_back)
    # feed horn on the dish axis
    fx = math.cos(rot[2]) * math.sin(rot[0]) * 0.0
    b.tube(0.1, 0.1, radius * 0.8, seg=5, x=x, y=y, z=z, rot=rot, mat=mat_back)
    b.tube(0.0, 0.3, 0.4, seg=8, x=x, y=y, z=z, rot=rot, mat=mat_face)


# --- platform on stilts ------------------------------------------------
b.tube(7.4, 7.0, 0.9, seg=12, z=0.45, mat=S)
b.tube(6.8, 6.8, 0.4, seg=12, z=1.1, mat=P)
for i in range(6):
    a = i / 6 * math.tau
    b.tube(0.5, 0.65, 3.0, seg=6, x=math.cos(a) * 5.6, y=math.sin(a) * 5.6, z=-1.2, mat=S)
b.ring(7.1, 0.14, seg=22, ring_seg=5, z=1.3, mat=M)
for i in range(12):                                      # deck rail posts
    a = i / 12 * math.tau
    b.tube(0.1, 0.1, 1.0, seg=5, x=math.cos(a) * 6.9, y=math.sin(a) * 6.9, z=1.8, mat=M)
b.ring(6.9, 0.07, seg=26, ring_seg=5, z=2.3, mat=M)

# --- hub drum ----------------------------------------------------------
b.tube(3.6, 3.4, 4.6, seg=10, z=3.6, mat=S)
b.ring(3.6, 0.18, seg=18, ring_seg=6, z=2.0, mat=C)
b.ring(3.5, 0.18, seg=18, ring_seg=6, z=5.4, mat=C)
for i in range(10):                                      # port panels round the drum
    a = i / 10 * math.tau
    b.box(1.1, 0.16, 1.5, math.cos(a) * 3.48, math.sin(a) * 3.48, 3.6, rot=(0, 0, a), mat=C)
b.tube(4.0, 4.0, 0.4, seg=10, z=6.1, mat=M)

# --- lattice mast -------------------------------------------------------
lattice(2.5, 6.3, 22.0, legs=4, rungs=9, thick=0.3, taper=0.42)
# diagonal cable stays down to the deck
for i in range(4):
    a = i / 4 * math.tau + math.pi / 4
    b.box(0.12, 0.12, 9.6, math.cos(a) * 4.4, math.sin(a) * 4.4, 9.4,
          rot=(0, 0.22 * math.cos(a) * 0, a), mat=M)

# --- dish cluster on the mast ------------------------------------------
for i, (z, r, a) in enumerate(((10.0, 2.3, 0.3), (13.6, 1.8, 2.4), (17.0, 1.5, 4.3))):
    dish(r, math.cos(a) * 2.6, math.sin(a) * 2.6, z, (math.pi / 2 - 0.45, 0, a))
    b.box(1.4, 0.3, 0.3, math.cos(a) * 1.8, math.sin(a) * 1.8, z, rot=(0, 0, a), mat=M)

# --- crown: spoke antennas and the beacon -------------------------------
b.tube(1.4, 1.4, 1.0, seg=8, z=22.3, mat=S)
for i in range(8):
    a = i / 8 * math.tau
    b.box(2.6, 0.12, 0.12, math.cos(a) * 1.9, math.sin(a) * 1.9, 23.0, rot=(0, 0, a), mat=M)
    b.tube(0.14, 0.14, 1.4, seg=5, x=math.cos(a) * 3.1, y=math.sin(a) * 3.1, z=23.6, mat=M)
b.ring(3.1, 0.1, seg=22, ring_seg=5, z=24.2, mat=C)
b.tube(0.9, 0.5, 1.4, seg=8, z=23.6, mat=P)
b.tube(0.18, 0.18, 3.0, seg=5, z=25.6, mat=M)
b.tube(0.0, 0.7, 1.2, seg=8, z=27.4, mat=C)

# --- ground cable anchors -----------------------------------------------
for i in range(3):
    a = i / 3 * math.tau + 0.6
    cx, cy = math.cos(a) * 9.6, math.sin(a) * 9.6
    b.tube(1.1, 1.3, 1.2, seg=6, x=cx, y=cy, z=0.6, mat=S)
    b.tube(0.3, 0.3, 1.8, seg=6, x=cx, y=cy, z=1.8, rot=(0.5 * math.cos(a) * 0, 0, a), mat=M)
    b.tube(0.5, 0.5, 0.3, seg=8, x=cx, y=cy, z=2.8, mat=C)

b.save('voltreach-relay', colours={
    S: (0.13, 0.19, 0.30),
    M: (0.40, 0.48, 0.58),
    C: (0.08, 0.80, 0.94),
    P: (0.56, 0.64, 0.70),
})
