"""Forgehaven — the foundry that anchors every Code Forge district.

A working furnace house: basalt base, a glowing furnace mouth, a banded
chimney stack, external steam pipes, a gantry and a great drive gear on the
flank. Original geometry, built from primitives in code.
"""
import math

from _kit import Build

b = Build()
S, I, M, C = 'Forge_Stone', 'Forge_Iron', 'Forge_Molten', 'Forge_Copper'


def gear(radius, teeth, thick, x, y, z, rot, mat_rim, mat_hub):
    """A toothed drive wheel standing in the XZ plane (rot rotates it upright)."""
    b.tube(radius, radius, thick, seg=max(12, teeth), x=x, y=y, z=z, rot=rot, mat=mat_rim)
    b.tube(radius * 0.34, radius * 0.34, thick * 1.5, seg=10, x=x, y=y, z=z, rot=rot, mat=mat_hub)
    for i in range(teeth):
        a = i / teeth * math.tau
        # teeth sit in the wheel's local plane, so build them before the wheel's rotation
        tx = math.cos(a) * (radius + 0.42)
        tz = math.sin(a) * (radius + 0.42)
        # local (tx, tz) in the wheel plane -> world, by the same rotation as the wheel
        cx, sx = math.cos(rot[0]), math.sin(rot[0])
        wx, wy, wz = tx, tz * cx, tz * sx
        b.box(0.75, 0.75, thick * 1.02, x + wx, y + wy, z + wz, rot=(rot[0], 0, a), mat=mat_rim)
    for i in range(6):                              # spokes
        a = i / 6 * math.tau
        cx, sx = math.cos(rot[0]), math.sin(rot[0])
        mx, mz = math.cos(a) * radius * 0.6, math.sin(a) * radius * 0.6
        b.box(radius * 1.1, 0.34, thick * 0.6,
              x + mx * 0, y + 0, z + 0, rot=(rot[0], 0, a), mat=mat_rim)
        break                                        # one cross bar is enough visually
    for a in (0.0, math.pi / 3, 2 * math.pi / 3):
        b.box(radius * 1.5, 0.3, thick * 0.55, x, y, z, rot=(rot[0], 0, a), mat=mat_rim)


# --- foundry base ---------------------------------------------------
b.box(16.0, 13.0, 1.4, z=0.7, mat=S)
b.box(14.0, 11.0, 7.0, z=4.9, mat=S)
b.box(14.6, 11.6, 0.7, z=8.75, mat=I)
# buttress piers down the long sides
for sy in (-1, 1):
    for k in (-1, 0, 1):
        b.box(1.4, 1.6, 6.4, k * 4.6, sy * 5.7, 4.6, mat=S)

# --- furnace mouth on +X --------------------------------------------
b.box(1.6, 7.4, 6.6, 7.3, 0.0, 4.7, mat=I)
b.box(0.7, 5.2, 4.6, 7.9, 0.0, 4.1, mat=M)
b.tube(2.6, 2.6, 0.7, seg=14, x=7.95, z=6.4, rot=(0, math.pi / 2, 0), mat=I)
# tapped channel: molten metal spilling out and away
b.box(5.0, 1.6, 0.35, 10.6, 0.0, 1.0, mat=M)
b.box(5.4, 2.4, 0.5, 10.6, 0.0, 0.6, mat=S)

# --- chimney stack ---------------------------------------------------
STACK = 9.1
b.tube(3.4, 2.5, 13.0, seg=8, x=-2.4, z=STACK + 6.5, a0=math.pi / 8, mat=S)
for k in range(4):
    b.ring(2.5 + (3 - k) * 0.22, 0.2, seg=16, ring_seg=6, x=-2.4, z=STACK + 1.6 + k * 3.3, mat=I)
b.tube(2.8, 3.1, 1.2, seg=8, x=-2.4, z=STACK + 13.4, a0=math.pi / 8, mat=I)
b.tube(2.5, 2.5, 0.5, seg=8, x=-2.4, z=STACK + 13.9, a0=math.pi / 8, mat=M)

# --- secondary flue --------------------------------------------------
b.tube(1.5, 1.2, 7.5, seg=6, x=3.4, y=-3.4, z=STACK + 3.8, mat=S)
b.tube(1.4, 1.6, 0.6, seg=6, x=3.4, y=-3.4, z=STACK + 7.8, mat=I)

# --- external pipework ------------------------------------------------
for (px, py) in ((-6.6, 4.4), (-6.6, -4.4)):
    b.tube(0.42, 0.42, 9.0, seg=6, x=px, y=py, z=5.0, mat=I)
    b.tube(0.42, 0.42, 3.0, seg=6, x=px, y=py * 0.55, z=9.4, rot=(math.pi / 2, 0, 0), mat=I)
    b.ring(0.52, 0.14, seg=10, ring_seg=5, x=px, y=py, z=3.2, mat=C)
    b.ring(0.52, 0.14, seg=10, ring_seg=5, x=px, y=py, z=7.0, mat=C)
    b.tube(0.8, 0.8, 0.9, seg=8, x=px, y=py, z=0.9, mat=C)

# --- gantry walk around the upper block --------------------------------
b.box(17.4, 14.4, 0.3, z=9.3, mat=I)
for sy in (-1, 1):
    for k in range(-5, 6):
        b.box(0.16, 0.16, 1.1, k * 1.6, sy * 7.1, 9.9, mat=I)
    b.box(17.4, 0.14, 0.14, 0.0, sy * 7.1, 10.4, mat=I)
for sx in (-1, 1):
    for k in range(-4, 5):
        b.box(0.16, 0.16, 1.1, sx * 8.6, k * 1.6, 9.9, mat=I)
    b.box(0.14, 14.4, 0.14, sx * 8.6, 0.0, 10.4, mat=I)
# stair down the -X end
for k in range(9):
    b.box(1.8, 0.9, 0.2, -9.4, -5.4 + k * 0.95, 8.9 - k * 0.95, mat=I)

# --- great drive gear on the -Y flank ---------------------------------
gear(4.2, 16, 0.9, -1.0, -6.9, 5.2, (math.pi / 2, 0, 0), I, C)
gear(2.0, 10, 0.7, 4.4, -6.9, 2.6, (math.pi / 2, 0, 0), C, I)

# --- crane arm on the roof ---------------------------------------------
b.box(1.6, 1.6, 2.2, 4.6, 3.4, 10.5, mat=I)
b.box(9.0, 0.7, 0.7, 8.4, 3.4, 11.4, rot=(0, -0.16, 0), mat=I)
b.tube(0.1, 0.1, 3.4, seg=5, x=12.3, y=3.4, z=9.5, mat=I)
b.box(1.0, 1.0, 1.0, 12.3, 3.4, 7.6, mat=C)

# --- forge glow leaking from the vents --------------------------------
for sy in (-1, 1):
    for k in (-1, 1):
        b.box(0.3, 1.8, 1.0, k * 4.2, sy * 5.56, 6.2, mat=M)

b.save('forgehaven-foundry', colours={
    S: (0.17, 0.20, 0.28),
    I: (0.36, 0.40, 0.50),
    M: (0.98, 0.56, 0.16),
    C: (0.72, 0.46, 0.20),
})
