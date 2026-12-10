"""Shared mesh helpers for the realm landmarks we model in Blender.

Run inside Blender with `exec(open(...).read())` on the scripts next to
this one. Everything is built from plain vertex/face lists rather than bpy.ops,
so nothing depends on the operator context of whatever Blender the artist has
open, and the result is byte-for-byte reproducible.

No AI model or texture generation is involved: these are primitives placed by
hand in code, with flat colour materials that the game replaces at runtime.

    from _kit import Build
    b = Build()
    b.box(4, 4, 10, z=5, mat='Stone')
    b.save('aegis-bastion')
"""
import math
import os
import sys

import bpy

OUT = os.environ.get('CR_REALM_SRC', '/tmp/realm-src')


class Build:
    """Accumulates primitives into one mesh with per-face material slots."""

    def __init__(self):
        self.verts = []
        self.faces = []
        self.fmat = []
        self.mats = []          # material names, in slot order

    # -- internals ---------------------------------------------------
    def _slot(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def _emit(self, pts, faces, mat, pos, rot, scale):
        """Append local-space pts/faces transformed into world space."""
        base = len(self.verts)
        cz, sz = math.cos(rot[2]), math.sin(rot[2])
        cy, sy = math.cos(rot[1]), math.sin(rot[1])
        cx, sx = math.cos(rot[0]), math.sin(rot[0])
        for (x, y, z) in pts:
            x, y, z = x * scale[0], y * scale[1], z * scale[2]
            y, z = y * cx - z * sx, y * sx + z * cx       # X
            x, z = x * cy + z * sy, -x * sy + z * cy      # Y
            x, y = x * cz - y * sz, x * sz + y * cz       # Z
            self.verts.append((x + pos[0], y + pos[1], z + pos[2]))
        m = self._slot(mat)
        for f in faces:
            self.faces.append(tuple(base + i for i in f))
            self.fmat.append(m)

    # -- primitives --------------------------------------------------
    def box(self, w, d, h, x=0.0, y=0.0, z=0.0, rot=(0, 0, 0), mat='Stone'):
        hw, hd, hh = w / 2, d / 2, h / 2
        pts = [(-hw, -hd, -hh), (hw, -hd, -hh), (hw, hd, -hh), (-hw, hd, -hh),
               (-hw, -hd, hh), (hw, -hd, hh), (hw, hd, hh), (-hw, hd, hh)]
        # wound so every face points outwards
        faces = [(3, 2, 1, 0), (4, 5, 6, 7), (1, 5, 4, 0), (2, 6, 5, 1), (3, 7, 6, 2), (0, 4, 7, 3)]
        self._emit(pts, faces, mat, (x, y, z), rot, (1, 1, 1))

    def tube(self, r1, r2, h, seg=8, x=0.0, y=0.0, z=0.0, rot=(0, 0, 0), mat='Stone',
             a0=0.0, caps=True):
        """Cone/cylinder frustum. r2 == 0 gives a spike."""
        hh = h / 2
        pts, faces = [], []
        ring_b, ring_t = [], []
        for i in range(seg):
            a = a0 + i / seg * math.tau
            ring_b.append(len(pts)); pts.append((math.cos(a) * r1, math.sin(a) * r1, -hh))
        for i in range(seg):
            a = a0 + i / seg * math.tau
            ring_t.append(len(pts)); pts.append((math.cos(a) * r2, math.sin(a) * r2, hh))
        for i in range(seg):
            j = (i + 1) % seg
            faces.append((ring_b[i], ring_b[j], ring_t[j], ring_t[i]))
        if caps:
            faces.append(tuple(reversed(ring_b)))
            if r2 > 1e-6:
                faces.append(tuple(ring_t))
        self._emit(pts, faces, mat, (x, y, z), rot, (1, 1, 1))

    def ring(self, radius, thick, seg=20, ring_seg=6, x=0.0, y=0.0, z=0.0,
             rot=(0, 0, 0), mat='Trim'):
        """Torus, lying in the local XY plane."""
        pts, faces = [], []
        for i in range(seg):
            a = i / seg * math.tau
            cx, cy = math.cos(a) * radius, math.sin(a) * radius
            for j in range(ring_seg):
                b = j / ring_seg * math.tau
                rr = math.cos(b) * thick
                pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr, math.sin(b) * thick))
        for i in range(seg):
            ii = (i + 1) % seg
            for j in range(ring_seg):
                jj = (j + 1) % ring_seg
                faces.append((i * ring_seg + j, ii * ring_seg + j, ii * ring_seg + jj, i * ring_seg + jj))
        self._emit(pts, faces, mat, (x, y, z), rot, (1, 1, 1))

    def prism(self, pts2d, h, x=0.0, y=0.0, z=0.0, rot=(0, 0, 0), mat='Stone'):
        """Extrude a convex 2D outline (list of (x, y)) along Z."""
        n = len(pts2d)
        hh = h / 2
        pts = [(px, py, -hh) for px, py in pts2d] + [(px, py, hh) for px, py in pts2d]
        faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        for i in range(n):
            j = (i + 1) % n
            faces.append((i, j, j + n, i + n))
        self._emit(pts, faces, mat, (x, y, z), rot, (1, 1, 1))

    def crenellation(self, radius, merlons, w, h, z, mat='Stone', seg_r=None):
        """A ring of battlement teeth at height z."""
        for i in range(merlons):
            a = i / merlons * math.tau
            self.box(w, w * 0.7, h, math.cos(a) * radius, math.sin(a) * radius, z,
                     rot=(0, 0, a), mat=mat)

    # -- output ------------------------------------------------------
    def make_object(self, name, colours=None):
        """Turn the primitives into one Blender object in the open scene."""
        colours = colours or {}
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        me.validate(verbose=False)
        for slot in self.mats:
            mat = bpy.data.materials.get(slot) or bpy.data.materials.new(slot)
            mat.use_nodes = True
            rgb = colours.get(slot, (0.6, 0.6, 0.65))
            bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf:
                bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
            me.materials.append(mat)
        for f, m in zip(me.polygons, self.fmat):
            f.material_index = m
        me.shade_flat()

        obj = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(obj)
        print(f'{name}: {len(self.verts)} verts, {len(self.faces)} faces, slots {self.mats}')
        return obj

    def save(self, name, colours=None):
        clear_scene()
        self.make_object(name, colours)
        return export_glb(name)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)


def export_glb(name):
    """Write everything in the scene to <OUT>/<name>.glb."""
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB',
                              export_apply=True, export_materials='EXPORT',
                              export_yup=True)
    print(f'{name} -> {path}')
    return path


def run(script):
    """exec a landmark script that sits next to this file."""
    here = os.path.dirname(os.path.abspath(__file__))
    if here not in sys.path:
        sys.path.insert(0, here)
    exec(open(os.path.join(here, script)).read(), {'__file__': script})
