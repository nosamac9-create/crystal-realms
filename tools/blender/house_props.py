"""Props for the player's house.

Built the same way as the library props and with the same materials, so the
game colours them with the same table (src/art/blender-props.js).
No AI model generation.

The wardrobe is where the player edits their profile. Its back is on the
Y = 0 plane and its doors face -Y in Blender, which is +Z in the game.
"""
from _kit import Build, clear_scene, export_glb
from library_interior import WOOD, DARK, BRASS, CLOTH, TRIM, COLOURS, UP, turned

MIRROR = 'Lib_Mirror'
COLOURS[MIRROR] = (0.80, 0.86, 0.90)


def door_knob(b, x, y, z):
    b.tube(0.022, 0.034, 0.05, seg=8, x=x, y=y, z=z, rot=UP, mat=BRASS)


def wardrobe():
    """A wardrobe 1.4 m wide and 2.5 m high: one panelled door, one mirror door, a drawer."""
    b = Build()
    W, D = 1.4, 0.6
    foot, body = 0.14, 2.0
    top = foot + body
    front = -D
    for x in (-W / 2 + 0.1, W / 2 - 0.1):
        for y in (-0.1, -D + 0.1):
            turned(b, x, y, [(0, 0.05), (0.05, 0.075), (foot, 0.06)], DARK, seg=8)
    b.box(W, D, body, 0, -D / 2, foot + body / 2, mat=WOOD)
    b.box(W + 0.08, D + 0.05, 0.1, 0, -D / 2, foot + 0.05, mat=DARK)
    b.box(W + 0.12, D + 0.08, 0.1, 0, -D / 2, top + 0.05, mat=DARK)
    b.box(W + 0.05, D + 0.03, 0.04, 0, -D / 2, top - 0.02, mat=BRASS)
    b.prism([(-0.66, 0), (0.66, 0), (0.42, 0.2), (0, 0.3), (-0.42, 0.2)], 0.14, 0, -D / 2, top + 0.1, rot=UP, mat=WOOD)
    b.tube(0.07, 0.05, 0.06, seg=8, y=-D / 2, z=top + 0.43, mat=BRASS)

    drawer = 0.34
    drawer_z = foot + 0.12 + drawer / 2
    b.box(W - 0.12, 0.04, drawer - 0.06, 0, front - 0.02, drawer_z, mat=DARK)
    for x in (-0.32, 0.32):
        door_knob(b, x, front - 0.06, drawer_z)

    door_w = W / 2 - 0.08
    door_h = body - drawer - 0.2
    door_z = foot + 0.14 + drawer + door_h / 2
    for side in (-1, 1):
        b.box(door_w, 0.04, door_h, side * (door_w / 2 + 0.02), front - 0.02, door_z, mat=DARK)
        door_knob(b, side * 0.09, front - 0.06, door_z - 0.1)
    # left door: two sunk wooden panels
    left = -(door_w / 2 + 0.02)
    for part in (-1, 1):
        b.box(door_w - 0.16, 0.02, door_h * 0.42, left + 0.03, front - 0.045, door_z + part * door_h * 0.24, mat=WOOD)
    # right door: a full-length mirror in a brass frame
    right = door_w / 2 + 0.04
    glass_w, glass_h = door_w - 0.2, door_h - 0.16
    b.box(glass_w, 0.02, glass_h, right, front - 0.045, door_z, mat=MIRROR)
    for part in (-1, 1):
        b.box(0.025, 0.03, glass_h + 0.05, right + part * glass_w / 2, front - 0.05, door_z, mat=BRASS)
        b.box(glass_w + 0.05, 0.03, 0.025, right, front - 0.05, door_z + part * glass_h / 2, mat=BRASS)
    # a realm scarf left hanging over the corner of the wooden door
    b.box(0.2, 0.03, 0.62, -W / 2 + 0.16, front - 0.06, top - 0.36, mat=CLOTH)
    b.box(0.2, 0.034, 0.06, -W / 2 + 0.16, front - 0.06, top - 0.62, mat=TRIM)
    b.box(0.2, 0.1, 0.03, -W / 2 + 0.16, front - 0.02, top - 0.04, mat=CLOTH)
    return b


PROPS = {'Wardrobe': wardrobe}

if __name__ == '__main__':
    clear_scene()
    for prop_name, make in PROPS.items():
        make().make_object(prop_name, COLOURS)
    export_glb('house-props')
