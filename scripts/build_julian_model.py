import bpy
import bmesh
import math
import os
from mathutils import Vector

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color=(0.5, 0.5, 0.5, 1.0), metallic=0.04, roughness=0.82,
             use_vcol=True):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if use_vcol:
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = base_color
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_uv_and_vcol(obj, base_rgb, bottom_shade=0.82, top_shade=1.06, noise_amp=0.018,
                    smooth=True, uv_mode="box"):
    """
    uv_mode:
      - "box": tri-planar world-like UV for procedural fabric/skin bump
      - "planar_front": facing -Y in Blender (+Z in Three.js), viewer looks +Y:
          u=0 at xmin (viewer left), u=1 at xmax (viewer right)
          v=1 at zmax (top -> glTF v=0 -> canvas top with flipY=false)
      - "planar_back": facing +Y in Blender (-Z in Three.js), viewer looks -Y:
          u=0 at xmax (viewer left), u=1 at xmin (viewer right)
          v=1 at zmax (top -> glTF v=0 -> canvas top with flipY=false)
      - "planar_side_pos_x": facing +X in Blender (+X in Three.js), viewer looks -X:
          u=0 at ymin (character front = viewer left), u=1 at ymax (character back = viewer right)
          v=1 at zmax (top -> glTF v=0 -> canvas top with flipY=false)
    """
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)

    if smooth:
        for f in bm.faces:
            f.smooth = True

    uv_layer = bm.loops.layers.uv.verify()
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    xmin = min(xs) if xs else 0.0
    xmax = max(xs) if xs else 1.0
    xspan = max(xmax - xmin, 1e-4)
    ymin = min(ys) if ys else 0.0
    ymax = max(ys) if ys else 1.0
    yspan = max(ymax - ymin, 1e-4)
    zmin = min(zs) if zs else 0.0
    zmax = max(zs) if zs else 1.0
    zspan = max(zmax - zmin, 1e-4)

    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if uv_mode == "planar_front":
                u = (co.x - xmin) / xspan
                v = (co.z - zmin) / zspan
                loop[uv_layer].uv = (u, v)
            elif uv_mode == "planar_back":
                u = (xmax - co.x) / xspan
                v = (co.z - zmin) / zspan
                loop[uv_layer].uv = (u, v)
            elif uv_mode == "planar_side_pos_x":
                u = (co.y - ymin) / yspan
                v = (co.z - zmin) / zspan
                loop[uv_layer].uv = (u, v)
            else:
                if az >= ax and az >= ay:
                    u, v = co.x, co.y
                elif ax >= ay:
                    u, v = co.y, co.z
                else:
                    u, v = co.x, co.z
                loop[uv_layer].uv = (u * 1.6 + 0.5, v * 1.6 + 0.5)

    col_layer = bm.loops.layers.color.new("Col")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            t = (co.z - zmin) / zspan
            shade = bottom_shade + (top_shade - bottom_shade) * t
            up_boost = 0.035 * loop.vert.normal.z
            h = math.sin(co.x * 29.3 + co.y * 31.7 + co.z * 41.1) * noise_amp
            s = max(0.45, min(1.16, shade + up_boost + h))
            r = max(0.0, min(1.0, base_rgb[0] * s))
            g = max(0.0, min(1.0, base_rgb[1] * s))
            b = max(0.0, min(1.0, base_rgb[2] * s))
            loop[col_layer] = (r, g, b, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_sculpted_head(name, center=(0.0, -0.012, 1.602), segs=22, rings=16, mat=None):
    """
    Single unified anatomical sculpted head mesh for Julian (Subject 07):
    - Smooth forehead, slightly defined cheekbones, clean oval-tapered jawline & chin
    - Subtle brow ridge, gentle eye sockets, and smooth cheek-to-jaw transition (zero blocky seams!)
    - Subtle vertex-color facial shading (warm cheekbone highlight, soft under-eye confinement fatigue,
      subtle jawline shadow).
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)

    cx, cy, cz = center
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Base cranial proportions (width, depth, height)
        x = nx * 0.084
        y = ny * 0.102
        z = nz * 0.116

        # Front of face is ny < 0
        front = max(0.0, -ny)

        # Narrow temples slightly & fuller upper cranium at back
        if nz > 0.25:
            x *= 1.0 + 0.04 * (nz - 0.25)
            if ny > 0:
                y *= 1.05

        # Defined natural cheekbones (around nz in [-0.15, 0.12], lateral |nx| ~ 0.5-0.85, front)
        cheek_z = math.exp(-((nz + 0.04) / 0.24) ** 2)
        cheek_x = math.exp(-((abs(nx) - 0.62) / 0.28) ** 2)
        cheek_bump = cheek_z * cheek_x * front
        x += math.copysign(0.0055 * cheek_bump, nx)
        y -= 0.006 * cheek_bump

        # Clean oval-tapered jawline & chin (nz < -0.15)
        if nz < -0.12:
            jaw_t = min(1.0, (-0.12 - nz) / 0.88)
            # Taper width smoothly toward chin while keeping clean male jaw definition
            x *= (1.0 - 0.34 * (jaw_t ** 1.35))
            # Pull chin slightly forward & gently rounded
            chin_center = math.exp(-(nx / 0.38) ** 2) * front
            y -= 0.012 * jaw_t * chin_center
            # Tuck back of jaw/neck cleanly
            if ny > 0.05:
                y *= (1.0 - 0.36 * jaw_t)

        # Gentle orbital socket indentation around eyes (nz ~ 0.08, |nx| ~ 0.34, front)
        eye_z = math.exp(-((nz - 0.08) / 0.13) ** 2)
        eye_x = math.exp(-((abs(nx) - 0.34) / 0.18) ** 2)
        y += 0.0065 * eye_z * eye_x * (front ** 1.5)

        # Subtle brow ridge just above eyes (nz ~ 0.22)
        brow_z = math.exp(-((nz - 0.23) / 0.10) ** 2)
        brow_x = math.exp(-(nx / 0.65) ** 2)
        y -= 0.004 * brow_z * brow_x * (front ** 1.5)

        # Slightly flattened lower forehead for clean fringe seating
        if nz > 0.30 and front > 0.5:
            y += 0.003 * (front - 0.5) * min(1.0, (nz - 0.30) * 2.0)

        v.co = Vector((cx + x, cy + y, cz + z))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True

    uv_layer = bm.loops.layers.uv.verify()
    col_layer = bm.loops.layers.color.new("Col")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            lx = co.x - cx
            ly = co.y - cy
            lz = co.z - cz
            loop[uv_layer].uv = (lx * 4.0 + 0.5, lz * 4.0 + 0.5)

            # Subtle, realistic facial vertex shading (no harsh dark bands)
            r, g, b = 0.96, 0.95, 0.94
            # Gentle under-eye confinement fatigue (subtle desaturated shadow below eyes)
            if ly < -0.06:
                fatigue_z = math.exp(-((lz + 0.004) / 0.014) ** 2)
                fatigue_x = math.exp(-((abs(lx) - 0.030) / 0.017) ** 2)
                fat = fatigue_z * fatigue_x
                r -= 0.09 * fat
                g -= 0.11 * fat
                b -= 0.08 * fat
            # Very soft under-chin ambient occlusion
            if lz < -0.075:
                occ = min(1.0, (-0.075 - lz) / 0.045)
                r -= 0.08 * occ
                g -= 0.09 * occ
                b -= 0.09 * occ
            loop[col_layer] = (max(0.5, r), max(0.5, g), max(0.5, b), 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_loft(name, rings, mat=None, rgb=(0.5, 0.5, 0.5), segs=12,
                cap_bottom=True, cap_top=True, bottom_shade=0.82, top_shade=1.06, smooth=True):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    ring_verts = []

    for rdef in rings:
        cx, cy, cz, rx, ry = rdef[0], rdef[1], rdef[2], rdef[3], rdef[4]
        rot_x = rdef[5] if len(rdef) > 5 else 0.0
        cos_rx = math.cos(rot_x)
        sin_rx = math.sin(rot_x)
        verts = []
        for i in range(segs):
            ang = (i / segs) * math.pi * 2.0
            lx = math.cos(ang) * rx
            ly = math.sin(ang) * ry
            wy = cy + ly * cos_rx
            wz = cz + ly * sin_rx
            verts.append(bm.verts.new((cx + lx, wy, wz)))
        ring_verts.append(verts)

    for r in range(len(ring_verts) - 1):
        v0 = ring_verts[r]
        v1 = ring_verts[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((v0[i], v0[ni], v1[ni], v1[i]))

    if cap_bottom and ring_verts:
        b_ring = ring_verts[0]
        c_bot = bm.verts.new((rings[0][0], rings[0][1], rings[0][2]))
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((b_ring[ni], b_ring[i], c_bot))

    if cap_top and ring_verts:
        t_ring = ring_verts[-1]
        c_top = bm.verts.new((rings[-1][0], rings[-1][1], rings[-1][2]))
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((t_ring[i], t_ring[ni], c_top))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, bottom_shade=bottom_shade, top_shade=top_shade, smooth=smooth)
    return obj


def create_ellipsoid(name, radii, loc=(0, 0, 0), rot=(0, 0, 0), segs=12, rings=8,
                     mat=None, rgb=(0.5, 0.5, 0.5), smooth=True, bottom_shade=0.84, top_shade=1.06):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    for v in bm.verts:
        v.co.x *= radii[0]
        v.co.y *= radii[1]
        v.co.z *= radii[2]
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, bottom_shade=bottom_shade, top_shade=top_shade, smooth=smooth)
    return obj


def create_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.008, mat=None,
               rgb=(0.5, 0.5, 0.5), smooth=False, uv_mode="box", bottom_shade=0.84):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, bottom_shade=bottom_shade, smooth=smooth, uv_mode=uv_mode)
    return obj


def create_taper_cyl(name, r1, r2, depth, segs=10, loc=(0, 0, 0), rot=(0, 0, 0),
                     mat=None, rgb=(0.5, 0.5, 0.5), smooth=True, bottom_shade=0.84):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, bottom_shade=bottom_shade, smooth=smooth)
    return obj


def create_limb_segment(name, p0, p1, r0, r1, rx_scale=1.0, segs=10, mat=None, rgb=(0.5, 0.5, 0.5), bottom_shade=0.82):
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = max(diff.length, 1e-4)
    mid = (v0 + v1) * 0.5

    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    r_mid1 = r0 * 0.72 + r1 * 0.34
    r_mid2 = r0 * 0.32 + r1 * 0.72
    zs = [-0.5 * length, -0.18 * length, 0.18 * length, 0.5 * length]
    rads = [r0, r_mid1, r_mid2, r1]
    ring_verts = []
    for z, rad in zip(zs, rads):
        verts = []
        for i in range(segs):
            ang = (i / segs) * math.pi * 2.0
            verts.append(bm.verts.new((math.cos(ang) * rad * rx_scale, math.sin(ang) * rad, z)))
        ring_verts.append(verts)

    for r in range(len(ring_verts) - 1):
        a, b = ring_verts[r], ring_verts[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((a[i], a[ni], b[ni], b[i]))

    c0 = bm.verts.new((0, 0, -0.5 * length))
    c1 = bm.verts.new((0, 0, 0.5 * length))
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((ring_verts[0][ni], ring_verts[0][i], c0))
        bm.faces.new((ring_verts[-1][i], ring_verts[-1][ni], c1))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    obj.location = mid
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = quat
    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, bottom_shade=bottom_shade, smooth=True)
    return obj


def join_objects(objs, target_name, pivot_world=(0, 0, 0)):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = target_name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.scene.cursor.location = Vector(pivot_world)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return res


def remap_uvs_to_rect(obj, u0, v0, u1, v1):
    """Map all UVs of a mesh cleanly inside a normalized atlas sub-rectangle."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    us = [loop[uv_layer].uv[0] for f in bm.faces for loop in f.loops]
    vs = [loop[uv_layer].uv[1] for f in bm.faces for loop in f.loops]
    umin = min(us) if us else 0.0
    umax = max(us) if us else 1.0
    vmin = min(vs) if vs else 0.0
    vmax = max(vs) if vs else 1.0
    uspan = max(umax - umin, 1e-4)
    vspan = max(vmax - vmin, 1e-4)
    du = u1 - u0
    dv = v1 - v0
    for f in bm.faces:
        for loop in f.loops:
            u, v = loop[uv_layer].uv
            nu = u0 + ((u - umin) / uspan) * du
            nv = v0 + ((v - vmin) / vspan) * dv
            loop[uv_layer].uv = (nu, nv)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_decal_quad(name, width, height, loc, rot, mat, uv_rect, facing="back"):
    """
    Create a single 2-triangle decal quad with outward normal, white vertex color,
    and upright non-mirrored UVs mapped to uv_rect=(u0, v0, u1, v1) in Blender UV space.
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    hw = width * 0.5
    hh = height * 0.5
    u0, v0, u1, v1 = uv_rect

    bm = bmesh.new()
    if facing == "back":
        # Facing +Y in Blender (-Z in Three.js): viewer left = +X, right = -X, top = +Z
        verts = [
            bm.verts.new((+hw, 0.0, -hh)),  # viewer bottom-left
            bm.verts.new((-hw, 0.0, -hh)),  # viewer bottom-right
            bm.verts.new((-hw, 0.0, +hh)),  # viewer top-right
            bm.verts.new((+hw, 0.0, +hh)),  # viewer top-left
        ]
    elif facing == "side_pos_x":
        # Facing +X in Blender (+X in Three.js): viewer left = -Y (front), right = +Y (back), top = +Z
        verts = [
            bm.verts.new((0.0, -hw, -hh)),  # viewer bottom-left
            bm.verts.new((0.0, +hw, -hh)),  # viewer bottom-right
            bm.verts.new((0.0, +hw, +hh)),  # viewer top-right
            bm.verts.new((0.0, -hw, +hh)),  # viewer top-left
        ]
    else:
        raise ValueError(f"Unsupported decal quad facing: {facing}")

    face = bm.faces.new(verts)
    face.smooth = False
    uv_layer = bm.loops.layers.uv.verify()
    col_layer = bm.loops.layers.color.new("Col")
    uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    for loop, uv in zip(face.loops, uvs):
        loop[uv_layer].uv = uv
        loop[col_layer] = (1.0, 1.0, 1.0, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return obj


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_lights=False,
        export_image_format='AUTO',
        export_image_quality=85,
        export_attributes=True,
    )
    print(f"Exported {path}")


# ============================================================
# JULIAN (SUBJECT 07) — Junior Research Assistant (~1.75m)
# 1980s-1990s Cold-War Underground Research Facility Aesthetic
# Front faces -Y in Blender (+Z in Three.js)
# ============================================================
def build_julian_lod(lod_name, seg_hi, seg_mid, seg_lo, include_secondary=True, include_facial_nodes=True):
    clear_scene()

    is_potato = (lod_name == "potato")
    # 512x512 Potato shared coat+decal atlas UV rectangles in Blender UV space (v=1 is canvas top)
    POTATO_COAT_UV = (0.06, 0.56, 0.44, 0.94)
    POTATO_STENCIL_UV = (264.0 / 512.0, 1.0 - 218.0 / 512.0, 504.0 / 512.0, 1.0 - 38.0 / 512.0)
    POTATO_PATCH_UV = (8.0 / 512.0, 1.0 - 504.0 / 512.0, 248.0 / 512.0, 1.0 - 264.0 / 512.0)

    m_skin = make_mat("JulianSkin", roughness=0.70, metallic=0.02)
    m_fatigue = make_mat("JulianSkinFatigue", roughness=0.76, metallic=0.02)
    m_lips = make_mat("JulianLips", roughness=0.62, metallic=0.02)
    m_hair_dark = make_mat("JulianHairDark", roughness=0.62, metallic=0.04)
    m_hair_blonde = make_mat("JulianHairBlonde", roughness=0.58, metallic=0.04)
    m_eye_sclera = make_mat("JulianEyeSclera", roughness=0.22, metallic=0.02)
    m_eye_iris = make_mat("JulianEyeIris", roughness=0.16, metallic=0.04)
    m_labcoat = make_mat("JulianLabCoatAtlas" if is_potato else "JulianLabCoat", roughness=0.88, metallic=0.02)
    m_undershirt = make_mat("JulianUndershirt", roughness=0.90, metallic=0.01)
    m_trousers = make_mat("JulianTrousers", roughness=0.90, metallic=0.02)
    m_shoes = make_mat("JulianShoes", roughness=0.68, metallic=0.05)
    m_sole = make_mat("JulianShoeSole", roughness=0.88, metallic=0.02)
    m_belt = make_mat("JulianBelt", roughness=0.56, metallic=0.12)
    m_metal = make_mat("JulianMetal", roughness=0.38, metallic=0.55)
    m_badge = make_mat("JulianBadge", roughness=0.30, metallic=0.05, use_vcol=False)
    m_stencil = make_mat("JulianBackStencil", roughness=0.88, metallic=0.02, use_vcol=False)
    m_patch = make_mat("JulianSleevePatch", roughness=0.84, metallic=0.02, use_vcol=False)

    w_hi = (0.97, 0.97, 0.97)
    w_mid = (0.90, 0.90, 0.90)
    w_low = (0.82, 0.82, 0.82)

    root = bpy.data.objects.new("JulianRoot", None)
    bpy.context.collection.objects.link(root)

    # ------------------------------------------------------------
    # 1. PELVIS (pivot at (0, 0, 0.86))
    #    Muted grey-khaki trousers + dark belt + tailored open lab coat lower skirt
    # ------------------------------------------------------------
    pelvis_parts = [
        create_loft("PelvisTrousers", [
            (0.0, 0.002, 0.76, 0.148, 0.100),
            (0.0, 0.000, 0.86, 0.156, 0.106),
            (0.0, -0.002, 0.94, 0.154, 0.104),
        ], mat=m_trousers, rgb=w_hi, segs=seg_hi),
        create_loft("WaistBelt", [
            (0.0, -0.001, 0.915, 0.160, 0.110),
            (0.0, -0.001, 0.955, 0.158, 0.109),
        ], mat=m_belt, rgb=w_mid, segs=seg_mid),
        # Tailored mid-thigh lab coat skirt panels (flush to hips, overlapping waist cleanly)
        create_box("CoatSkirtBack", (0.292, 0.024, 0.305), (0.0, 0.104, 0.805),
                   rot=(math.radians(-3), 0, 0), bevel=0.005 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_mid, smooth=True, bottom_shade=0.88),
        create_box("CoatSkirtSideL", (0.026, 0.195, 0.300), (-0.156, 0.006, 0.805),
                   rot=(0, math.radians(-3), 0), bevel=0.005 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        create_box("CoatSkirtSideR", (0.026, 0.195, 0.300), (0.156, 0.006, 0.805),
                   rot=(0, math.radians(3), 0), bevel=0.005 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        create_box("CoatSkirtFrontL", (0.098, 0.024, 0.300), (-0.114, -0.098, 0.805),
                   rot=(0, 0, math.radians(-8)), bevel=0.005 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        create_box("CoatSkirtFrontR", (0.098, 0.024, 0.300), (0.114, -0.098, 0.805),
                   rot=(0, 0, math.radians(8)), bevel=0.005 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
    ]
    if include_secondary:
        pelvis_parts.extend([
            create_box("BeltBuckle", (0.042, 0.014, 0.032), (0.0, -0.112, 0.935),
                       bevel=0.003, mat=m_metal, rgb=w_hi),
            # Flat patch hip pockets on lab coat skirt
            create_box("CoatHipPocketL", (0.014, 0.098, 0.115), (-0.168, -0.018, 0.800),
                       rot=(0, math.radians(-3), 0), bevel=0.003, mat=m_labcoat, rgb=w_mid, bottom_shade=0.88),
            create_box("CoatHipPocketR", (0.014, 0.098, 0.115), (0.168, -0.018, 0.800),
                       rot=(0, math.radians(3), 0), bevel=0.003, mat=m_labcoat, rgb=w_mid, bottom_shade=0.88),
        ])
    if is_potato:
        for p in pelvis_parts:
            if p.data.materials and p.data.materials[0] == m_labcoat:
                remap_uvs_to_rect(p, *POTATO_COAT_UV)
    pelvis = join_objects(pelvis_parts, "Pelvis", pivot_world=(0, 0, 0.86))
    pelvis.parent = root

    # ------------------------------------------------------------
    # 2. SPINE / UPPER TORSO (pivot at (0, 0, 0.98))
    #    Unbuttoned off-white Research Division lab coat over dark charcoal/slate-blue undershirt
    # ------------------------------------------------------------
    spine_parts = [
        # Inner dark charcoal/slate-blue undershirt torso
        create_loft("UndershirtTorso", [
            (0.0, -0.004, 0.93, 0.150, 0.104),
            (0.0, -0.008, 1.06, 0.156, 0.110),
            (0.0, -0.012, 1.20, 0.174, 0.116),
            (0.0, -0.012, 1.32, 0.184, 0.114),
            (0.0, -0.006, 1.40, 0.102, 0.082),
        ], mat=m_undershirt, rgb=w_hi, segs=seg_hi),
        # Lab coat outer shell (back + sides + shoulders)
        create_loft("LabCoatBackShell", [
            (0.0, 0.010, 0.93, 0.166, 0.104),
            (0.0, 0.008, 1.08, 0.172, 0.108),
            (0.0, 0.004, 1.22, 0.188, 0.112),
            (0.0, 0.000, 1.34, 0.200, 0.110),
            (0.0, -0.002, 1.39, 0.174, 0.096),
            (0.0, -0.002, 1.425, 0.102, 0.082),
        ], mat=m_labcoat, rgb=w_hi, segs=seg_hi, bottom_shade=0.88),
        # Lab coat left & right open front panels (framing dark undershirt cleanly)
        create_box("LabCoatFrontL", (0.110, 0.032, 0.445), (-0.104, -0.102, 1.155),
                   rot=(0, 0, math.radians(-10)), bevel=0.008 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        create_box("LabCoatFrontR", (0.110, 0.032, 0.445), (0.104, -0.102, 1.155),
                   rot=(0, 0, math.radians(10)), bevel=0.008 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        # Folded lab coat collar around neck
        create_loft("LabCoatCollar", [
            (0.0, 0.000, 1.385, 0.098, 0.090),
            (0.0, 0.004, 1.446, 0.085, 0.080),
        ], mat=m_labcoat, rgb=w_mid, segs=seg_mid, cap_top=False, bottom_shade=0.88),
    ]

    if include_secondary:
        spine_parts.extend([
            # Flat, tailored folded lab coat lapels (flush against front panels, not cylindrical)
            create_box("CoatLapelL", (0.038, 0.014, 0.215), (-0.068, -0.116, 1.295),
                       rot=(math.radians(4), math.radians(-8), math.radians(-10)), bevel=0.003,
                       mat=m_labcoat, rgb=w_mid, smooth=True, bottom_shade=0.90),
            create_box("CoatLapelR", (0.038, 0.014, 0.215), (0.068, -0.116, 1.295),
                       rot=(math.radians(4), math.radians(8), math.radians(10)), bevel=0.003,
                       mat=m_labcoat, rgb=w_mid, smooth=True, bottom_shade=0.90),
            # Left chest pocket (+X) + pen tucked cleanly beside badge (no intersection!)
            create_box("LabChestPocketL", (0.076, 0.012, 0.084), (0.108, -0.118, 1.244),
                       rot=(0, 0, math.radians(10)), bevel=0.003, mat=m_labcoat, rgb=w_mid, bottom_shade=0.90),
            create_taper_cyl("PocketPen", 0.0042, 0.0036, 0.052, 6,
                             (0.144, -0.118, 1.286), rot=(0, math.radians(-6), 0),
                             mat=m_metal, rgb=w_hi),
            # Undershirt crew-neck rib trim
            create_loft("UndershirtCollar", [
                (0.0, -0.012, 1.385, 0.070, 0.068),
                (0.0, -0.014, 1.408, 0.066, 0.064),
            ], mat=m_undershirt, rgb=w_low, segs=seg_mid, cap_top=False),
            # Unbuttoned lab coat buttons
            create_ellipsoid("CoatBtn1", (0.007, 0.0035, 0.007), (-0.056, -0.119, 1.15),
                             segs=6, rings=4, mat=m_belt, rgb=w_mid),
            create_ellipsoid("CoatBtn2", (0.007, 0.0035, 0.007), (-0.056, -0.118, 1.05),
                             segs=6, rings=4, mat=m_belt, rgb=w_mid),
            create_ellipsoid("CoatBtn3", (0.007, 0.0035, 0.007), (-0.056, -0.116, 0.95),
                             segs=6, rings=4, mat=m_belt, rgb=w_mid),
        ])

    if is_potato:
        for p in spine_parts:
            if p.data.materials and p.data.materials[0] == m_labcoat:
                remap_uvs_to_rect(p, *POTATO_COAT_UV)
        # Embed 2-triangle "07 / SUBJECT" back stencil quad directly into Spine (0 extra draw calls)
        spine_parts.append(
            create_decal_quad(
                "BackStencil07PotatoQuad",
                0.150,
                0.120,
                (0.0, 0.124, 1.258),
                (math.radians(-3), 0, 0),
                m_labcoat,
                POTATO_STENCIL_UV,
                facing="back",
            )
        )

    spine = join_objects(spine_parts, "Spine", pivot_world=(0, 0, 0.98))
    spine.parent = pelvis
    spine.location = Vector((0, 0, 0.98)) - pelvis.location

    # Readable Subject 07 Containment ID Badge clipped to lab coat chest pocket
    badge_pos = Vector((0.102, -0.128, 1.246))
    badge = create_box(
        "Subject07Badge",
        (0.064, 0.005, 0.088),
        tuple(badge_pos),
        rot=(0, 0, math.radians(10)),
        bevel=0.001,
        mat=m_badge,
        rgb=(1.0, 1.0, 1.0),
        smooth=False,
        uv_mode="planar_front",
    )
    bpy.ops.object.select_all(action='DESELECT')
    badge.select_set(True)
    bpy.context.view_layer.objects.active = badge
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    badge.parent = spine
    badge.location = badge_pos - Vector((0, 0, 0.98))

    # Upper back "07 / SUBJECT" stencil plate (Ultra/Medium/Low standalone; Potato uses shared Spine atlas quad above)
    if not is_potato:
        stencil_pos = Vector((0.0, 0.122, 1.258))
        stencil = create_box(
            "BackStencil07",
            (0.150, 0.004, 0.120),
            tuple(stencil_pos),
            rot=(math.radians(-3), 0, 0),
            bevel=0.0,
            mat=m_stencil,
            rgb=(1.0, 1.0, 1.0),
            smooth=False,
            uv_mode="planar_back",
        )
        stencil.parent = spine
        stencil.location = stencil_pos - Vector((0, 0, 0.98))

    # ------------------------------------------------------------
    # 3. NECK (pivot at (0, 0, 1.42))
    # ------------------------------------------------------------
    neck_parts = [
        create_loft("NeckCore", [
            (0.0, -0.006, 1.38, 0.058, 0.056),
            (0.0, -0.010, 1.445, 0.050, 0.050),
            (0.0, -0.014, 1.505, 0.049, 0.049),
        ], mat=m_skin, rgb=w_mid, segs=seg_mid, bottom_shade=0.86),
    ]
    neck = join_objects(neck_parts, "Neck", pivot_world=(0, 0, 1.42))
    neck.parent = spine
    neck.location = Vector((0, 0, 1.42)) - Vector((0, 0, 0.98))

    # ------------------------------------------------------------
    # 4. HEAD (pivot at (0, -0.012, 1.48))
    #    Unified smooth anatomical sculpted head + refined nose, almond eyes,
    #    sleek choppy dark hair + signature bleached blonde front-left (+X) highlight!
    # ------------------------------------------------------------
    head_pivot = (0.0, -0.012, 1.48)
    head_segs = max(14, seg_hi + 4) if include_secondary else max(10, seg_hi)
    head_rings = max(12, seg_mid + 2) if include_secondary else max(8, seg_mid)

    head_parts = [
        # Single unified sculpted face/cranium/jawline/cheekbones/chin (zero seams!)
        create_sculpted_head("SculptedHead", center=(0.0, -0.012, 1.602),
                             segs=head_segs, rings=head_rings, mat=m_skin),
        # Natural medium-bridge nose with soft rounded tip
        create_taper_cyl("NoseBridge", 0.0105, 0.0068, 0.036, max(6, seg_lo),
                         (0.0, -0.109, 1.592), rot=(math.radians(-15), 0, 0),
                         mat=m_skin, rgb=w_hi, bottom_shade=0.90),
        create_ellipsoid("NoseTip", (0.0115, 0.0105, 0.0085), (0.0, -0.115, 1.576),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_hi, bottom_shade=0.90),
        # Ears
        create_ellipsoid("EarL", (0.010, 0.017, 0.028), (-0.082, -0.014, 1.598),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.86),
        create_ellipsoid("EarR", (0.010, 0.017, 0.028), (0.082, -0.014, 1.598),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.86),

        # Calm, observant almond-shaped dark eyes
        create_ellipsoid("EyeScleraL", (0.0145, 0.008, 0.0068), (-0.029, -0.103, 1.610),
                         rot=(0, 0, math.radians(-4)), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_eye_sclera, rgb=(0.96, 0.95, 0.93)),
        create_ellipsoid("EyeScleraR", (0.0145, 0.008, 0.0068), (0.029, -0.103, 1.610),
                         rot=(0, 0, math.radians(4)), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_eye_sclera, rgb=(0.96, 0.95, 0.93)),
        create_ellipsoid("EyeIrisL", (0.0068, 0.0050, 0.0058), (-0.029, -0.109, 1.610),
                         segs=max(6, seg_lo), rings=4, mat=m_eye_iris, rgb=(0.16, 0.14, 0.13)),
        create_ellipsoid("EyeIrisR", (0.0068, 0.0050, 0.0058), (0.029, -0.109, 1.610),
                         segs=max(6, seg_lo), rings=4, mat=m_eye_iris, rgb=(0.16, 0.14, 0.13)),

        # --------------------------------------------------------
        # SIGNATURE HAIRSTYLE (preserved across ALL 4 LODs!)
        # Sleek textured dark crown, choppy straight forward fringe,
        # longer feathered nape/sides, and distinctive bleached blonde
        # highlight section on front-left (+X) side!
        # --------------------------------------------------------
        create_ellipsoid("HairCrownDark", (0.092, 0.110, 0.088), (-0.006, -0.003, 1.656),
                         segs=seg_hi, rings=seg_mid, mat=m_hair_dark, rgb=w_hi),
        create_ellipsoid("HairBackUpper", (0.088, 0.076, 0.088), (0.0, 0.044, 1.608),
                         segs=seg_mid, rings=seg_lo, mat=m_hair_dark, rgb=w_mid),
        create_ellipsoid("HairNapeLong", (0.074, 0.048, 0.068), (0.0, 0.056, 1.542),
                         rot=(math.radians(12), 0, 0), segs=seg_mid, rings=seg_lo,
                         mat=m_hair_dark, rgb=w_low),
        # Dark side hair (character's right = -X)
        create_ellipsoid("HairSideRightDark", (0.022, 0.052, 0.068), (-0.082, 0.006, 1.614),
                         rot=(math.radians(8), math.radians(-8), 0), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_hair_dark, rgb=w_mid),
        # Dark under-layer on character's left (+X) behind the blonde front sweep
        create_ellipsoid("HairSideLeftBackDark", (0.022, 0.046, 0.068), (0.082, 0.026, 1.608),
                         rot=(math.radians(8), math.radians(8), 0), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_hair_dark, rgb=w_mid),
        # Straight/choppy dark forward fringe across forehead (viewer's left & center)
        create_box("HairFringeDarkMain", (0.098, 0.032, 0.044), (-0.023, -0.092, 1.662),
                   rot=(math.radians(14), 0, math.radians(-3)), bevel=0.008,
                   mat=m_hair_dark, rgb=w_hi, smooth=True),
        # Dark upper-left crown & left temple volumes preserving original silhouette
        create_ellipsoid("HairCrownLeftDark", (0.048, 0.058, 0.052), (0.044, -0.044, 1.676),
                         rot=(math.radians(12), math.radians(14), math.radians(8)),
                         segs=seg_mid, rings=seg_lo, mat=m_hair_dark, rgb=w_hi),
        create_ellipsoid("HairSideLeftFrontDark", (0.024, 0.046, 0.062), (0.078, -0.032, 1.632),
                         rot=(math.radians(10), math.radians(12), math.radians(6)),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_hair_dark, rgb=w_mid),
        # Dark outer-left fringe framing so blonde patch transitions naturally into dark temple hair
        create_box("HairFringeDarkLeftOuter", (0.028, 0.028, 0.046), (0.062, -0.078, 1.658),
                   rot=(math.radians(14), math.radians(10), math.radians(16)), bevel=0.007,
                   mat=m_hair_dark, rgb=w_mid, smooth=True),

        # SUBTLE WARM-BLONDE FRONT-LEFT (+X) FRINGE HIGHLIGHT PATCH (ALL 4 LODs!)
        create_box("HairBlondeFringeCore", (0.041, 0.028, 0.045), (0.040, -0.092, 1.655),
                   rot=(math.radians(15), math.radians(10), math.radians(13)), bevel=0.008,
                   mat=m_hair_blonde, rgb=w_hi, smooth=True, bottom_shade=0.92),
    ]

    if include_secondary:
        head_parts.extend([
            # Subtle nostril wings
            create_ellipsoid("NostrilL", (0.006, 0.005, 0.004), (-0.009, -0.111, 1.575),
                             segs=6, rings=4, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
            create_ellipsoid("NostrilR", (0.006, 0.005, 0.004), (0.009, -0.111, 1.575),
                             segs=6, rings=4, mat=m_skin, rgb=w_mid, bottom_shade=0.88),

            # Sleek tapered dark fringe locks (clean choppy bangs just above eyebrows)
            create_box("FringeLockDarkL", (0.028, 0.016, 0.038), (-0.058, -0.095, 1.652),
                       rot=(math.radians(14), 0, math.radians(-8)), bevel=0.004,
                       mat=m_hair_dark, rgb=w_mid, smooth=True),
            create_box("FringeLockDarkC1", (0.030, 0.016, 0.036), (-0.024, -0.102, 1.654),
                       rot=(math.radians(14), 0, math.radians(-2)), bevel=0.004,
                       mat=m_hair_dark, rgb=w_hi, smooth=True),
            create_box("FringeLockDarkC2", (0.028, 0.015, 0.037), (0.007, -0.103, 1.654),
                       rot=(math.radians(14), 0, math.radians(4)), bevel=0.004,
                       mat=m_hair_dark, rgb=w_mid, smooth=True),

            # Tapered warm-blonde front-left fringe highlight strands (staggered for natural transition)
            create_box("BlondeLockFront1", (0.018, 0.015, 0.038), (0.029, -0.099, 1.649),
                       rot=(math.radians(14), math.radians(6), math.radians(9)), bevel=0.004,
                       mat=m_hair_blonde, rgb=w_hi, smooth=True, bottom_shade=0.92),
            create_box("BlondeLockFront2", (0.021, 0.016, 0.044), (0.046, -0.093, 1.651),
                       rot=(math.radians(14), math.radians(10), math.radians(15)), bevel=0.004,
                       mat=m_hair_blonde, rgb=w_hi, smooth=True, bottom_shade=0.92),
            # Dark outer-left fringe & temple locks preserving silhouette while framing the highlight
            create_box("FringeLockDarkOuterL", (0.018, 0.016, 0.042), (0.064, -0.080, 1.648),
                       rot=(math.radians(14), math.radians(10), math.radians(18)), bevel=0.004,
                       mat=m_hair_dark, rgb=w_mid, smooth=True),
            create_box("HairLockTempleDark", (0.018, 0.030, 0.054), (0.080, -0.048, 1.624),
                       rot=(math.radians(10), math.radians(10), math.radians(8)), bevel=0.004,
                       mat=m_hair_dark, rgb=w_mid, smooth=True),

            # Feathered longer back-side tufts (layered nape silhouette from reference)
            create_ellipsoid("NapeTuftL", (0.018, 0.026, 0.038), (-0.072, 0.036, 1.564),
                             rot=(math.radians(14), math.radians(-14), math.radians(-10)),
                             segs=seg_lo, rings=4, mat=m_hair_dark, rgb=w_low),
            create_ellipsoid("NapeTuftR", (0.018, 0.026, 0.038), (0.072, 0.036, 1.564),
                             rot=(math.radians(14), math.radians(14), math.radians(10)),
                             segs=seg_lo, rings=4, mat=m_hair_dark, rgb=w_low),
        ])

    # Static brows & lips on Low/Potato if articulated facial nodes are omitted
    if not include_facial_nodes:
        head_parts.extend([
            create_box("BrowStaticL", (0.028, 0.006, 0.0055), (-0.029, -0.107, 1.625),
                       rot=(0, 0, math.radians(-6)), bevel=0.0, mat=m_hair_dark, rgb=w_mid),
            create_box("BrowStaticR", (0.028, 0.006, 0.0055), (0.029, -0.107, 1.625),
                       rot=(0, 0, math.radians(6)), bevel=0.0, mat=m_hair_dark, rgb=w_mid),
            create_box("MouthStatic", (0.032, 0.008, 0.008), (0.0, -0.105, 1.546),
                       bevel=0.0, mat=m_lips, rgb=w_mid),
        ])

    head = join_objects(head_parts, "Head", pivot_world=head_pivot)
    head.parent = neck
    head.location = Vector(head_pivot) - Vector((0, 0, 1.42))

    # Articulated facial expression nodes (Ultra & Medium)
    if include_facial_nodes:
        def attach_face_part(obj, world_pos, node_name):
            res = join_objects([obj], node_name, pivot_world=world_pos)
            res.parent = head
            res.location = Vector(world_pos) - Vector(head_pivot)
            return res

        brow_l = create_box("LeftBrowMesh", (0.028, 0.007, 0.0055), (-0.029, -0.107, 1.625),
                            rot=(0, 0, math.radians(-7)), bevel=0.0018, mat=m_hair_dark, rgb=w_mid)
        attach_face_part(brow_l, (-0.029, -0.107, 1.625), "LeftBrow")

        brow_r = create_box("RightBrowMesh", (0.028, 0.007, 0.0055), (0.029, -0.107, 1.625),
                            rot=(0, 0, math.radians(7)), bevel=0.0018, mat=m_hair_dark, rgb=w_mid)
        attach_face_part(brow_r, (0.029, -0.107, 1.625), "RightBrow")

        lid_l = create_box("LeftLidMesh", (0.026, 0.005, 0.0050), (-0.029, -0.108, 1.615),
                           bevel=0.001, mat=m_skin, rgb=w_mid, bottom_shade=0.90)
        attach_face_part(lid_l, (-0.029, -0.108, 1.615), "LeftEyelid")

        lid_r = create_box("RightLidMesh", (0.026, 0.005, 0.0050), (0.029, -0.108, 1.615),
                           bevel=0.001, mat=m_skin, rgb=w_mid, bottom_shade=0.90)
        attach_face_part(lid_r, (0.029, -0.108, 1.615), "RightEyelid")

        mouth = create_ellipsoid("MouthMesh", (0.018, 0.0065, 0.0058), (0.0, -0.105, 1.546),
                                 segs=max(8, seg_lo), rings=max(4, seg_lo - 2), mat=m_lips, rgb=w_hi)
        attach_face_part(mouth, (0.0, -0.105, 1.546), "JawMouth")

    # ------------------------------------------------------------
    # 5. ARMS — Lab coat sleeves rolled to mid-forearm + exposed forearms & sculpted hands
    # ------------------------------------------------------------
    def build_arm(side_name, side):
        sh = (side * 0.192, -0.006, 1.325)
        el = (side * 0.220, -0.016, 1.055)
        cuff = (side * 0.216, -0.036, 1.000)
        wr = (side * 0.208, -0.084, 0.822)

        upper_parts = [
            create_ellipsoid(f"{side_name}_Shoulder", (0.060, 0.060, 0.064),
                             (side * 0.186, -0.006, 1.325),
                             segs=seg_mid, rings=seg_lo, mat=m_labcoat, rgb=w_hi, bottom_shade=0.88),
            create_limb_segment(f"{side_name}_UpperSleeve", sh, el, 0.052, 0.043,
                                segs=seg_mid, mat=m_labcoat, rgb=w_hi, bottom_shade=0.88),
            create_ellipsoid(f"{side_name}_Elbow", (0.042, 0.042, 0.042), el,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_labcoat, rgb=w_mid, bottom_shade=0.88),
        ]
        if is_potato:
            for p in upper_parts:
                if p.data.materials and p.data.materials[0] == m_labcoat:
                    remap_uvs_to_rect(p, *POTATO_COAT_UV)
            if side == 1:
                # Embed 2-triangle Research Division sleeve patch quad directly into RightUpperArm (0 extra draw calls)
                upper_parts.append(
                    create_decal_quad(
                        "ResearchSleevePatchPotatoQuad",
                        0.058,
                        0.068,
                        (0.2565, -0.011, 1.215),
                        (0, math.radians(-6), 0),
                        m_labcoat,
                        POTATO_PATCH_UV,
                        facing="side_pos_x",
                    )
                )

        upper_arm = join_objects(upper_parts, f"{side_name}UpperArm", pivot_world=sh)
        upper_arm.parent = spine
        upper_arm.location = Vector(sh) - Vector((0, 0, 0.98))

        # Research Division Sleeve Patch on the +X outer sleeve (Ultra/Medium/Low standalone; Potato uses shared RightUpperArm atlas quad above)
        if side == 1 and not is_potato:
            patch_world = Vector((0.254, -0.011, 1.215))
            patch = create_box(
                "ResearchSleevePatch",
                (0.005, 0.058, 0.068),
                tuple(patch_world),
                rot=(0, math.radians(-6), 0),
                bevel=0.0,
                mat=m_patch,
                rgb=(1.0, 1.0, 1.0),
                smooth=False,
                uv_mode="planar_side_pos_x",
            )
            patch.parent = upper_arm
            patch.location = patch_world - Vector(sh)

        forearm_parts = [
            create_taper_cyl(f"{side_name}_RolledCuff", 0.047, 0.044, 0.058, seg_mid,
                             cuff, rot=(math.radians(14), 0, 0), mat=m_labcoat, rgb=w_low, bottom_shade=0.86),
            create_limb_segment(f"{side_name}_ForearmSkin", cuff, wr, 0.034, 0.025,
                                segs=seg_mid, mat=m_skin, rgb=w_hi, bottom_shade=0.88),
            create_ellipsoid(f"{side_name}_Palm", (0.021, 0.034, 0.040),
                             (side * 0.204, -0.098, 0.778),
                             rot=(math.radians(14), 0, side * math.radians(-6)),
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.88),
        ]
        if is_potato:
            for p in forearm_parts:
                if p.data.materials and p.data.materials[0] == m_labcoat:
                    remap_uvs_to_rect(p, *POTATO_COAT_UV)
        if include_secondary:
            forearm_parts.extend([
                create_limb_segment(f"{side_name}_Thumb",
                                    (side * 0.192, -0.096, 0.786),
                                    (side * 0.178, -0.118, 0.756),
                                    0.009, 0.007, segs=6, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
                create_limb_segment(f"{side_name}_FingersInner",
                                    (side * 0.198, -0.106, 0.758),
                                    (side * 0.192, -0.120, 0.712),
                                    0.014, 0.009, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88),
                create_limb_segment(f"{side_name}_FingersOuter",
                                    (side * 0.212, -0.102, 0.760),
                                    (side * 0.208, -0.114, 0.718),
                                    0.012, 0.008, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88),
            ])
        else:
            forearm_parts.append(
                create_limb_segment(f"{side_name}_FingersSimple",
                                    (side * 0.204, -0.104, 0.760),
                                    (side * 0.200, -0.116, 0.716),
                                    0.016, 0.011, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88)
            )

        forearm = join_objects(forearm_parts, f"{side_name}Forearm", pivot_world=el)
        forearm.parent = upper_arm
        forearm.location = Vector(el) - Vector(sh)

    build_arm("Left", -1)
    build_arm("Right", 1)

    # ------------------------------------------------------------
    # 6. LEGS — Muted grey-khaki institutional trousers + practical rubber-soled lab shoes
    #    Grounded strictly at z = 0.000
    # ------------------------------------------------------------
    def build_leg(side_name, side):
        x = side * 0.096
        hip = (x, 0.0, 0.82)
        knee = (x, -0.010, 0.44)
        ankle = (x, 0.006, 0.105)

        thigh_parts = [
            create_limb_segment(f"{side_name}_Thigh", hip, knee, 0.078, 0.058,
                                segs=seg_mid, mat=m_trousers, rgb=w_hi),
            create_ellipsoid(f"{side_name}_Knee", (0.058, 0.058, 0.052), knee,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_trousers, rgb=w_mid),
        ]
        thigh = join_objects(thigh_parts, f"{side_name}Thigh", pivot_world=hip)
        thigh.parent = pelvis
        thigh.location = Vector(hip) - Vector((0, 0, 0.86))

        shin_parts = [
            create_limb_segment(f"{side_name}_Shin", knee, ankle, 0.055, 0.044,
                                segs=seg_mid, mat=m_trousers, rgb=w_mid),
            create_taper_cyl(f"{side_name}_PantCuff", 0.050, 0.048, 0.038, seg_lo,
                             (x, 0.002, 0.125), mat=m_trousers, rgb=w_low),
            create_taper_cyl(f"{side_name}_ShoeCollar", 0.043, 0.044, 0.068, seg_lo,
                             (x, 0.002, 0.072), mat=m_shoes, rgb=w_mid),
            create_box(f"{side_name}_ShoeSole", (0.090, 0.218, 0.026),
                       (x, -0.040, 0.013), bevel=0.004 if include_secondary else 0.0,
                       mat=m_sole, rgb=w_hi, smooth=False),
            create_ellipsoid(f"{side_name}_ShoeVamp", (0.044, 0.088, 0.030),
                             (x, -0.062, 0.038), segs=seg_lo, rings=max(4, seg_lo - 2),
                             mat=m_shoes, rgb=w_mid),
        ]
        shin = join_objects(shin_parts, f"{side_name}Shin", pivot_world=knee)
        shin.parent = thigh
        shin.location = Vector(knee) - Vector(hip)

    build_leg("Left", -1)
    build_leg("Right", 1)

    export_glb(f"julian_{lod_name}.glb")


if __name__ == "__main__":
    build_julian_lod("ultra", seg_hi=18, seg_mid=14, seg_lo=10, include_secondary=True, include_facial_nodes=True)
    build_julian_lod("medium", seg_hi=12, seg_mid=10, seg_lo=8, include_secondary=True, include_facial_nodes=True)
    build_julian_lod("low", seg_hi=10, seg_mid=8, seg_lo=6, include_secondary=False, include_facial_nodes=False)
    build_julian_lod("potato", seg_hi=8, seg_mid=6, seg_lo=6, include_secondary=False, include_facial_nodes=False)
    print("All 4 Julian (Subject 07) LOD models built successfully.")
