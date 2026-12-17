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


def create_sculpted_head(name, center=(0.0, -0.010, 1.622), segs=22, rings=16, mat=None):
    """
    Single unified anatomical sculpted head mesh for the Default Operator:
    - Grounded natural male facial proportions, smooth forehead, gentle cheekbones,
      balanced oval-square jawline and rounded chin
    - Gentle orbital sockets seated cleanly behind black rectangular glasses
    - Natural upper-lip philtrum contour for clean mustache placement
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)

    cx, cy, cz = center
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Balanced cranial proportions (width, depth, height) -> total character height ~1.77m
        x = nx * 0.086
        y = ny * 0.103
        z = nz * 0.118

        # Front of face is ny < 0
        front = max(0.0, -ny)

        # Slightly fuller upper-back cranium
        if nz > 0.25:
            x *= 1.0 + 0.035 * (nz - 0.25)
            if ny > 0:
                y *= 1.05

        # Natural cheekbones
        cheek_z = math.exp(-((nz + 0.03) / 0.24) ** 2)
        cheek_x = math.exp(-((abs(nx) - 0.62) / 0.28) ** 2)
        cheek_bump = cheek_z * cheek_x * front
        x += math.copysign(0.005 * cheek_bump, nx)
        y -= 0.0055 * cheek_bump

        # Natural rounded-oval male jawline & chin
        if nz < -0.10:
            jaw_t = min(1.0, (-0.10 - nz) / 0.90)
            x *= (1.0 - 0.30 * (jaw_t ** 1.32))
            chin_center = math.exp(-(nx / 0.40) ** 2) * front
            y -= 0.011 * jaw_t * chin_center
            if ny > 0.05:
                y *= (1.0 - 0.35 * jaw_t)

        # Gentle orbital socket indentation behind glasses
        eye_z = math.exp(-((nz - 0.08) / 0.13) ** 2)
        eye_x = math.exp(-((abs(nx) - 0.34) / 0.18) ** 2)
        y += 0.006 * eye_z * eye_x * (front ** 1.5)

        # Subtle brow ridge
        brow_z = math.exp(-((nz - 0.23) / 0.10) ** 2)
        brow_x = math.exp(-(nx / 0.65) ** 2)
        y -= 0.0042 * brow_z * brow_x * (front ** 1.5)

        # Slightly flattened upper forehead for clean forward fringe seating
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

            # Warm, natural grounded facial vertex shading
            r, g, b = 0.96, 0.95, 0.94
            if ly < -0.06:
                # Subtle natural orbital shadow
                orb_z = math.exp(-((lz - 0.002) / 0.015) ** 2)
                orb_x = math.exp(-((abs(lx) - 0.030) / 0.018) ** 2)
                orb = orb_z * orb_x
                r -= 0.05 * orb
                g -= 0.06 * orb
                b -= 0.05 * orb
            # Soft under-chin ambient occlusion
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


def create_decal_quad(name, width, height, loc, rot, mat, uv_rect, facing="side_pos_x"):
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
        verts = [
            bm.verts.new((+hw, 0.0, -hh)),
            bm.verts.new((-hw, 0.0, -hh)),
            bm.verts.new((-hw, 0.0, +hh)),
            bm.verts.new((+hw, 0.0, +hh)),
        ]
    elif facing == "side_pos_x":
        verts = [
            bm.verts.new((0.0, -hw, -hh)),
            bm.verts.new((0.0, +hw, -hh)),
            bm.verts.new((0.0, +hw, +hh)),
            bm.verts.new((0.0, -hw, +hh)),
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

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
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
        use_selection=False,
        export_lights=False,
        export_cameras=False,
        export_apply=False,
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_materials='EXPORT',
        export_vertex_color='ACTIVE',
    )
    print(f"Exported {path} ({os.path.getsize(path)} bytes)")


def build_default_operator_lod(lod_name, seg_hi, seg_mid, seg_lo, include_secondary, include_facial_nodes):
    """
    Build the standalone Default Operator (Playable Character) for PROJECT AFTERMATH.
    - ~1.77m tall, grounded strictly at minZ = 0.0 (minY = 0.0 on glTF export)
    - Recognizable facial likeness: dark straight hair with natural forward fringe,
      black rectangular glasses with realistic frames & transparent lenses, visible mustache,
      grounded facial proportions & natural expression
    - Late-1980s/early-1990s Cold-War underground facility utility outfit:
      dark charcoal-olive utility jacket with practical rolled sleeves, dark undershirt,
      durable facility trousers, practical work boots, subtle facility ID badge & sleeve patch
    - Full-body articulated hierarchy with independently animatable LeftHand & RightHand
      nodes pivoted at the wrists for future first-person weapon/hand integration
    """
    clear_scene()
    is_potato = (lod_name == "potato")

    # Neutral shading multipliers so Three.js PBR materials carry exact calibrated hues
    w_hi = (0.98, 0.98, 0.98)
    w_mid = (0.91, 0.91, 0.91)
    w_low = (0.83, 0.83, 0.83)

    # Materials (mapped by name in src/defaultOperatorCharacter.ts)
    m_skin = make_mat("OperatorSkin", roughness=0.66, metallic=0.02)
    m_lips = make_mat("OperatorLips", roughness=0.62, metallic=0.02)
    m_hair = make_mat("OperatorHair", roughness=0.64, metallic=0.04)
    m_mustache = make_mat("OperatorMustache", roughness=0.68, metallic=0.03)
    m_glasses_frame = make_mat("OperatorGlassesFrame", roughness=0.38, metallic=0.14)
    m_glasses_lens = make_mat("OperatorGlassesLens", roughness=0.08, metallic=0.16)
    m_eye_sclera = make_mat("OperatorEyeSclera", roughness=0.28, metallic=0.02)
    m_eye_iris = make_mat("OperatorEyeIris", roughness=0.20, metallic=0.04)
    m_jacket = make_mat("OperatorJacketAtlas" if is_potato else "OperatorJacket", roughness=0.86, metallic=0.03)
    m_undershirt = make_mat("OperatorUndershirt", roughness=0.90, metallic=0.02)
    m_trousers = make_mat("OperatorTrousers", roughness=0.88, metallic=0.02)
    m_boots = make_mat("OperatorBoots", roughness=0.68, metallic=0.06)
    m_sole = make_mat("OperatorBootSole", roughness=0.92, metallic=0.02)
    m_belt = make_mat("OperatorBelt", roughness=0.56, metallic=0.12)
    m_metal = make_mat("OperatorMetal", roughness=0.34, metallic=0.66)
    m_badge = make_mat("OperatorBadge", roughness=0.34, metallic=0.04, use_vcol=False)
    m_patch = make_mat("OperatorSleevePatch", roughness=0.84, metallic=0.02, use_vcol=False)

    # Potato UV atlas rects (matches buildPotatoOperatorJacketAtlas in defaultOperatorCharacter.ts)
    POTATO_JACKET_UV = (0.04, 0.04, 0.46, 0.96)
    POTATO_PATCH_UV = (0.52, 0.04, 0.96, 0.96)

    # ------------------------------------------------------------
    # 1. PELVIS (pivot at (0, 0, 0.88))
    # ------------------------------------------------------------
    pelvis_parts = [
        create_loft("PelvisCore", [
            (0.0, 0.002, 0.79, 0.148, 0.104),
            (0.0, 0.000, 0.88, 0.162, 0.114),
            (0.0, -0.002, 0.965, 0.156, 0.108),
        ], mat=m_trousers, rgb=w_hi, segs=seg_mid),
        create_loft("UtilityBelt", [
            (0.0, 0.000, 0.930, 0.165, 0.116),
            (0.0, 0.000, 0.968, 0.164, 0.115),
        ], mat=m_belt, rgb=w_hi, segs=seg_mid),
        create_box("BeltBuckle", (0.044, 0.018, 0.042), (0, -0.117, 0.949),
                   bevel=0.003 if include_secondary else 0.0, mat=m_metal, rgb=w_hi),
    ]
    if include_secondary:
        for side in (-1, 1):
            pelvis_parts.append(
                create_box(f"BeltLoop_{side}", (0.012, 0.014, 0.046), (side * 0.092, -0.102, 0.952),
                           bevel=0.001, mat=m_trousers, rgb=w_low)
            )
        # Subtle hip utility pouch on left hip (restrained, grounded facility gear)
        pelvis_parts.append(
            create_box("SmallRadioClip", (0.030, 0.056, 0.078), (-0.166, -0.010, 0.928),
                       bevel=0.004, mat=m_belt, rgb=w_mid)
        )

    pelvis = join_objects(pelvis_parts, "Pelvis", pivot_world=(0, 0, 0.88))

    # ------------------------------------------------------------
    # 2. SPINE / UPPER TORSO (pivot at (0, 0, 1.00))
    #    Dark charcoal-olive Cold-War facility utility jacket over dark undershirt
    # ------------------------------------------------------------
    spine_parts = [
        # Jacket lower hem & main torso
        create_loft("JacketTorso", [
            (0.0, 0.004, 0.84, 0.174, 0.122),
            (0.0, 0.000, 0.96, 0.166, 0.118),
            (0.0, -0.004, 1.13, 0.174, 0.124),
            (0.0, -0.005, 1.29, 0.194, 0.126),
            (0.0, -0.004, 1.385, 0.184, 0.112),
        ], mat=m_jacket, rgb=w_hi, segs=seg_hi, bottom_shade=0.86),

        # Practical dark crew-neck undershirt visible inside open jacket collar
        create_box("UndershirtFront", (0.096, 0.032, 0.185), (0.0, -0.114, 1.315),
                   bevel=0.006 if include_secondary else 0.0, mat=m_undershirt, rgb=w_hi, smooth=True),
        create_taper_cyl("UndershirtNeckRing", 0.068, 0.064, 0.028, seg_mid,
                         (0.0, -0.008, 1.392), mat=m_undershirt, rgb=w_mid),

        # Structured Cold-War utility jacket collar (left, right, back)
        create_box("CollarBack", (0.148, 0.030, 0.058), (0.0, 0.072, 1.402),
                   rot=(math.radians(-12), 0, 0), bevel=0.005 if include_secondary else 0.0,
                   mat=m_jacket, rgb=w_mid, smooth=True),
        create_box("CollarLapelL", (0.044, 0.022, 0.115), (-0.064, -0.120, 1.345),
                   rot=(math.radians(8), math.radians(-10), math.radians(-16)),
                   bevel=0.004 if include_secondary else 0.0, mat=m_jacket, rgb=w_mid, smooth=True),
        create_box("CollarLapelR", (0.044, 0.022, 0.115), (0.064, -0.120, 1.345),
                   rot=(math.radians(8), math.radians(10), math.radians(16)),
                   bevel=0.004 if include_secondary else 0.0, mat=m_jacket, rgb=w_mid, smooth=True),

        # Front storm placket covering jacket zipper
        create_box("JacketPlacket", (0.032, 0.016, 0.405), (0.0, -0.126, 1.075),
                   bevel=0.003 if include_secondary else 0.0, mat=m_jacket, rgb=w_low, smooth=True),
    ]

    if include_secondary:
        spine_parts.extend([
            # Dual utility chest pockets with flaps
            create_box("ChestPocketL", (0.082, 0.016, 0.092), (-0.098, -0.126, 1.242),
                       rot=(0, 0, math.radians(-10)), bevel=0.003, mat=m_jacket, rgb=w_mid, smooth=True),
            create_box("ChestFlapL", (0.086, 0.018, 0.024), (-0.099, -0.129, 1.284),
                       rot=(0, 0, math.radians(-10)), bevel=0.002, mat=m_jacket, rgb=w_low, smooth=True),
            create_box("ChestPocketR", (0.082, 0.016, 0.092), (0.098, -0.126, 1.242),
                       rot=(0, 0, math.radians(10)), bevel=0.003, mat=m_jacket, rgb=w_mid, smooth=True),
            create_box("ChestFlapR", (0.086, 0.018, 0.024), (0.099, -0.129, 1.284),
                       rot=(0, 0, math.radians(10)), bevel=0.002, mat=m_jacket, rgb=w_low, smooth=True),
            # Lower hip utility pockets
            create_box("LowerPocketL", (0.088, 0.018, 0.098), (-0.114, -0.118, 0.995),
                       rot=(0, 0, math.radians(-14)), bevel=0.003, mat=m_jacket, rgb=w_low, smooth=True),
            create_box("LowerPocketR", (0.088, 0.018, 0.098), (0.114, -0.118, 0.995),
                       rot=(0, 0, math.radians(14)), bevel=0.003, mat=m_jacket, rgb=w_low, smooth=True),
            # Subtle shoulder tabs (grounded 1980s field utility detail, not armor)
            create_box("ShoulderTabL", (0.086, 0.032, 0.010), (-0.132, -0.004, 1.388),
                       rot=(0, math.radians(-10), 0), bevel=0.002, mat=m_jacket, rgb=w_low, smooth=True),
            create_box("ShoulderTabR", (0.086, 0.032, 0.010), (0.132, -0.004, 1.388),
                       rot=(0, math.radians(10), 0), bevel=0.002, mat=m_jacket, rgb=w_low, smooth=True),
            # Subtle placket snap buttons
            create_ellipsoid("SnapBtn1", (0.006, 0.004, 0.006), (0.0, -0.135, 1.215), segs=6, rings=4, mat=m_metal, rgb=w_mid),
            create_ellipsoid("SnapBtn2", (0.006, 0.004, 0.006), (0.0, -0.135, 1.115), segs=6, rings=4, mat=m_metal, rgb=w_mid),
            create_ellipsoid("SnapBtn3", (0.006, 0.004, 0.006), (0.0, -0.135, 1.015), segs=6, rings=4, mat=m_metal, rgb=w_mid),
            # Badge lanyard clip
            create_box("BadgeClip", (0.016, 0.008, 0.016), (0.098, -0.136, 1.298),
                       bevel=0.001, mat=m_metal, rgb=w_hi),
        ])

    if is_potato:
        for p in spine_parts:
            if p.data.materials and p.data.materials[0] == m_jacket:
                remap_uvs_to_rect(p, *POTATO_JACKET_UV)

    spine = join_objects(spine_parts, "Spine", pivot_world=(0, 0, 1.00))
    spine.parent = pelvis
    spine.location = Vector((0, 0, 1.00)) - pelvis.location

    # Readable Cold-War Facility Operator ID Badge clipped to right chest pocket (all 4 LODs)
    badge_pos = Vector((0.099, -0.139, 1.244))
    badge = create_box(
        "OperatorBadge",
        (0.058, 0.005, 0.080),
        tuple(badge_pos),
        rot=(0, 0, math.radians(10)),
        bevel=0.001 if include_secondary else 0.0,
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
    badge.location = badge_pos - Vector((0, 0, 1.00))

    # ------------------------------------------------------------
    # 3. NECK (pivot at (0, 0, 1.42))
    # ------------------------------------------------------------
    neck_parts = [
        create_loft("NeckCore", [
            (0.0, -0.006, 1.385, 0.062, 0.058),
            (0.0, -0.009, 1.445, 0.054, 0.053),
            (0.0, -0.012, 1.518, 0.052, 0.052),
        ], mat=m_skin, rgb=w_mid, segs=seg_mid, bottom_shade=0.86),
    ]
    neck = join_objects(neck_parts, "Neck", pivot_world=(0, 0, 1.42))
    neck.parent = spine
    neck.location = Vector((0, 0, 1.42)) - Vector((0, 0, 1.00))

    # ------------------------------------------------------------
    # 4. HEAD (pivot at (0, -0.010, 1.50))
    #    - Grounded anatomical facial proportions & natural expression
    #    - Dark straight hair with natural forward fringe (ALL 4 LODs)
    #    - Black rectangular glasses with realistic frames & transparent lenses (ALL 4 LODs)
    #    - Visible dark mustache (ALL 4 LODs)
    # ------------------------------------------------------------
    head_pivot = (0.0, -0.010, 1.50)
    head_segs = max(14, seg_hi + 4) if include_secondary else max(10, seg_hi)
    head_rings = max(12, seg_mid + 2) if include_secondary else max(8, seg_mid)

    head_parts = [
        # Unified sculpted head (crown around z=1.745m -> with hair ~1.77m total height)
        create_sculpted_head("SculptedHead", center=(0.0, -0.010, 1.622),
                             segs=head_segs, rings=head_rings, mat=m_skin),
        # Natural nose bridge & rounded tip
        create_taper_cyl("NoseBridge", 0.011, 0.0072, 0.038, max(6, seg_lo),
                         (0.0, -0.109, 1.613), rot=(math.radians(-15), 0, 0),
                         mat=m_skin, rgb=w_hi, bottom_shade=0.90),
        create_ellipsoid("NoseTip", (0.012, 0.011, 0.0085), (0.0, -0.116, 1.596),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_hi, bottom_shade=0.90),
        # Ears
        create_ellipsoid("EarL", (0.011, 0.018, 0.029), (-0.084, -0.012, 1.618),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.86),
        create_ellipsoid("EarR", (0.011, 0.018, 0.029), (0.084, -0.012, 1.618),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.86),

        # Eyes (clearly visible behind transparent rectangular glasses)
        create_ellipsoid("EyeScleraL", (0.0145, 0.0085, 0.0075), (-0.030, -0.103, 1.630),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_eye_sclera, rgb=(0.96, 0.95, 0.93)),
        create_ellipsoid("EyeScleraR", (0.0145, 0.0085, 0.0075), (0.030, -0.103, 1.630),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_eye_sclera, rgb=(0.96, 0.95, 0.93)),
        create_ellipsoid("EyeIrisL", (0.0070, 0.0052, 0.0062), (-0.030, -0.110, 1.630),
                         segs=max(6, seg_lo), rings=4, mat=m_eye_iris, rgb=(0.18, 0.14, 0.12)),
        create_ellipsoid("EyeIrisR", (0.0070, 0.0052, 0.0062), (0.030, -0.110, 1.630),
                         segs=max(6, seg_lo), rings=4, mat=m_eye_iris, rgb=(0.18, 0.14, 0.12)),

        # --------------------------------------------------------
        # RECOGNIZABLE HAIRSTYLE (preserved across ALL 4 LODs!)
        # Dark, straight hair with smooth curved natural forward fringe
        # --------------------------------------------------------
        create_ellipsoid("HairCrown", (0.093, 0.111, 0.088), (0.0, -0.003, 1.676),
                         segs=seg_hi, rings=seg_mid, mat=m_hair, rgb=w_hi),
        create_ellipsoid("HairBack", (0.087, 0.074, 0.084), (0.0, 0.045, 1.628),
                         segs=seg_mid, rings=seg_lo, mat=m_hair, rgb=w_mid),
        create_ellipsoid("HairNape", (0.070, 0.042, 0.050), (0.0, 0.055, 1.568),
                         rot=(math.radians(10), 0, 0), segs=seg_mid, rings=seg_lo,
                         mat=m_hair, rgb=w_low),
        create_ellipsoid("HairSideL", (0.020, 0.048, 0.062), (-0.081, 0.002, 1.646),
                         rot=(math.radians(6), math.radians(-6), 0), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_hair, rgb=w_mid),
        create_ellipsoid("HairSideR", (0.020, 0.048, 0.062), (0.081, 0.002, 1.646),
                         rot=(math.radians(6), math.radians(6), 0), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_hair, rgb=w_mid),
        # Smooth curved forward fringe hugging the upper forehead cleanly above the glasses
        create_ellipsoid("HairFringeBase", (0.080, 0.042, 0.044), (0.0, -0.074, 1.682),
                         rot=(math.radians(14), 0, 0), segs=seg_mid, rings=seg_lo,
                         mat=m_hair, rgb=w_hi),
        create_ellipsoid("HairFringeSweepL", (0.046, 0.028, 0.032), (-0.036, -0.083, 1.674),
                         rot=(math.radians(18), math.radians(-8), math.radians(-16)),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_hair, rgb=w_mid),
        create_ellipsoid("HairFringeSweepR", (0.046, 0.028, 0.032), (0.036, -0.083, 1.674),
                         rot=(math.radians(18), math.radians(8), math.radians(16)),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_hair, rgb=w_mid),

        # --------------------------------------------------------
        # VISIBLE MUSTACHE (preserved across ALL 4 LODs!)
        # Smooth continuous arch resting cleanly between nose base and upper lip
        # --------------------------------------------------------
        create_ellipsoid("MustacheArch", (0.024, 0.0095, 0.0068), (0.0, -0.107, 1.577),
                         segs=max(10, seg_mid), rings=max(5, seg_lo - 2), mat=m_mustache, rgb=w_hi),
        create_ellipsoid("MustacheWingL", (0.014, 0.0072, 0.0052), (-0.018, -0.102, 1.574),
                         rot=(0, math.radians(-18), math.radians(-24)),
                         segs=max(8, seg_lo), rings=4, mat=m_mustache, rgb=w_mid),
        create_ellipsoid("MustacheWingR", (0.014, 0.0072, 0.0052), (0.018, -0.102, 1.574),
                         rot=(0, math.radians(18), math.radians(24)),
                         segs=max(8, seg_lo), rings=4, mat=m_mustache, rgb=w_mid),
    ]

    if include_secondary:
        head_parts.extend([
            # Nostril wings
            create_ellipsoid("NostrilL", (0.0062, 0.0052, 0.0042), (-0.0095, -0.112, 1.594),
                             segs=6, rings=4, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
            create_ellipsoid("NostrilR", (0.0062, 0.0052, 0.0042), (0.0095, -0.112, 1.594),
                             segs=6, rings=4, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
            # Subtle curved straight-hair fringe strands hugging forehead curvature
            create_ellipsoid("FringeStrandL", (0.022, 0.012, 0.026), (-0.044, -0.090, 1.668),
                             rot=(math.radians(16), math.radians(-10), math.radians(-20)),
                             segs=seg_lo, rings=4, mat=m_hair, rgb=w_mid),
            create_ellipsoid("FringeStrandC1", (0.024, 0.012, 0.024), (-0.014, -0.098, 1.670),
                             rot=(math.radians(16), 0, math.radians(-4)),
                             segs=seg_lo, rings=4, mat=m_hair, rgb=w_hi),
            create_ellipsoid("FringeStrandC2", (0.024, 0.012, 0.025), (0.018, -0.097, 1.669),
                             rot=(math.radians(16), 0, math.radians(6)),
                             segs=seg_lo, rings=4, mat=m_hair, rgb=w_mid),
            create_ellipsoid("FringeStrandR", (0.022, 0.012, 0.025), (0.046, -0.089, 1.667),
                             rot=(math.radians(16), math.radians(10), math.radians(20)),
                             segs=seg_lo, rings=4, mat=m_hair, rgb=w_mid),
            # Neat sideburns
            create_ellipsoid("SideburnL", (0.009, 0.014, 0.024), (-0.081, -0.032, 1.616),
                             segs=6, rings=4, mat=m_hair, rgb=w_low),
            create_ellipsoid("SideburnR", (0.009, 0.014, 0.024), (0.081, -0.032, 1.616),
                             segs=6, rings=4, mat=m_hair, rgb=w_low),
        ])

    # ------------------------------------------------------------
    # BLACK RECTANGULAR GLASSES (preserved across ALL 4 LODs!)
    # Realistic frames + transparent lenses
    # ------------------------------------------------------------
    gz = 1.630
    gy = -0.123
    frame_t = 0.0048
    lens_w = 0.041
    lens_h = 0.026
    if include_secondary:
        for side in (-1, 1):
            cx = side * 0.033
            head_parts.extend([
                create_box(f"GlassTop_{side}", (lens_w + frame_t * 2.1, 0.0055, frame_t * 1.15),
                           (cx, gy, gz + lens_h * 0.5), bevel=0.001, mat=m_glasses_frame, rgb=w_hi),
                create_box(f"GlassBot_{side}", (lens_w + frame_t * 2.0, 0.0055, frame_t),
                           (cx, gy, gz - lens_h * 0.5), bevel=0.001, mat=m_glasses_frame, rgb=w_hi),
                create_box(f"GlassIn_{side}", (frame_t, 0.0055, lens_h),
                           (cx - side * (lens_w * 0.5 + frame_t * 0.45), gy, gz), bevel=0.001, mat=m_glasses_frame, rgb=w_hi),
                create_box(f"GlassOut_{side}", (frame_t * 1.1, 0.0055, lens_h),
                           (cx + side * (lens_w * 0.5 + frame_t * 0.45), gy, gz), bevel=0.001, mat=m_glasses_frame, rgb=w_hi),
                create_box(f"GlassLens_{side}", (lens_w - 0.001, 0.0022, lens_h - 0.001),
                           (cx, gy + 0.0008, gz), bevel=0.0, mat=m_glasses_lens, rgb=w_hi),
                # Temple arm extending cleanly back to ear
                create_box(f"GlassTemple_{side}", (0.0042, 0.112, 0.0048),
                           (side * 0.067, gy + 0.056, gz + 0.003),
                           rot=(0, 0, side * math.radians(-8)), bevel=0.001, mat=m_glasses_frame, rgb=w_mid),
                # Subtle temple hinge pin
                create_box(f"GlassHinge_{side}", (0.005, 0.003, 0.004),
                           (side * 0.058, gy - 0.0015, gz + 0.008), bevel=0.0, mat=m_metal, rgb=w_hi),
            ])
        head_parts.append(
            create_box("GlassBridge", (0.022, 0.0055, 0.0048), (0.0, gy, gz + 0.004),
                       bevel=0.001, mat=m_glasses_frame, rgb=w_hi)
        )
    else:
        # Lightweight Low & Potato black rectangular glasses (keeps frame + transparent lenses + temples!)
        head_parts.extend([
            create_box("GlassTopBar", (0.118, 0.006, 0.0055), (0.0, gy, gz + lens_h * 0.5),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_hi),
            create_box("GlassBotL", (0.046, 0.0055, 0.0045), (-0.033, gy, gz - lens_h * 0.5),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_hi),
            create_box("GlassBotR", (0.046, 0.0055, 0.0045), (0.033, gy, gz - lens_h * 0.5),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_hi),
            create_box("GlassSideL", (0.005, 0.0055, lens_h), (-0.056, gy, gz),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_hi),
            create_box("GlassSideR", (0.005, 0.0055, lens_h), (0.056, gy, gz),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_hi),
            create_box("GlassBridgeLow", (0.018, 0.0055, 0.005), (0.0, gy, gz + 0.004),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_hi),
            create_box("GlassLensL", (lens_w, 0.0022, lens_h), (-0.033, gy + 0.0008, gz),
                       bevel=0.0, mat=m_glasses_lens, rgb=w_hi),
            create_box("GlassLensR", (lens_w, 0.0022, lens_h), (0.033, gy + 0.0008, gz),
                       bevel=0.0, mat=m_glasses_lens, rgb=w_hi),
            create_box("GlassTempleL", (0.0045, 0.105, 0.0048), (-0.067, gy + 0.052, gz + 0.003),
                       rot=(0, 0, math.radians(8)), bevel=0.0, mat=m_glasses_frame, rgb=w_mid),
            create_box("GlassTempleR", (0.0045, 0.105, 0.0048), (0.067, gy + 0.052, gz + 0.003),
                       rot=(0, 0, math.radians(-8)), bevel=0.0, mat=m_glasses_frame, rgb=w_mid),
        ])

    # Static brows & lips on Low/Potato if articulated facial nodes are omitted
    if not include_facial_nodes:
        head_parts.extend([
            create_box("BrowStaticL", (0.029, 0.006, 0.0055), (-0.030, -0.108, 1.646),
                       rot=(0, 0, math.radians(-5)), bevel=0.0, mat=m_hair, rgb=w_mid),
            create_box("BrowStaticR", (0.029, 0.006, 0.0055), (0.030, -0.108, 1.646),
                       rot=(0, 0, math.radians(5)), bevel=0.0, mat=m_hair, rgb=w_mid),
            create_box("MouthStatic", (0.032, 0.007, 0.0065), (0.0, -0.106, 1.562),
                       bevel=0.0, mat=m_lips, rgb=w_mid),
        ])

    head = join_objects(head_parts, "Head", pivot_world=head_pivot)
    head.parent = neck
    head.location = Vector(head_pivot) - Vector((0, 0, 1.44))

    # Articulated facial expression nodes (Ultra & Medium)
    if include_facial_nodes:
        def attach_face_part(obj, world_pos, node_name):
            res = join_objects([obj], node_name, pivot_world=world_pos)
            res.parent = head
            res.location = Vector(world_pos) - Vector(head_pivot)
            return res

        brow_l = create_box("LeftBrowMesh", (0.029, 0.007, 0.0058), (-0.030, -0.108, 1.646),
                            rot=(0, 0, math.radians(-5)), bevel=0.0018, mat=m_hair, rgb=w_mid)
        attach_face_part(brow_l, (-0.030, -0.108, 1.646), "LeftBrow")

        brow_r = create_box("RightBrowMesh", (0.029, 0.007, 0.0058), (0.030, -0.108, 1.646),
                            rot=(0, 0, math.radians(5)), bevel=0.0018, mat=m_hair, rgb=w_mid)
        attach_face_part(brow_r, (0.030, -0.108, 1.646), "RightBrow")

        lid_l = create_box("LeftLidMesh", (0.026, 0.005, 0.0052), (-0.030, -0.109, 1.635),
                           bevel=0.001, mat=m_skin, rgb=w_mid, bottom_shade=0.90)
        attach_face_part(lid_l, (-0.030, -0.109, 1.635), "LeftEyelid")

        lid_r = create_box("RightLidMesh", (0.026, 0.005, 0.0052), (0.030, -0.109, 1.635),
                           bevel=0.001, mat=m_skin, rgb=w_mid, bottom_shade=0.90)
        attach_face_part(lid_r, (0.030, -0.109, 1.635), "RightEyelid")

        mouth = create_ellipsoid("MouthMesh", (0.0175, 0.0065, 0.0052), (0.0, -0.106, 1.562),
                                 segs=max(8, seg_lo), rings=max(4, seg_lo - 2), mat=m_lips, rgb=w_hi)
        attach_face_part(mouth, (0.0, -0.106, 1.562), "JawMouth")

    # ------------------------------------------------------------
    # 5. ARMS — UpperArm -> Forearm (rolled cuff + forearm) -> Hand (wrist pivot!)
    #    LeftHand and RightHand are independent child nodes pivoted at the wrist
    #    for independent hand animation & future first-person weapon integration.
    # ------------------------------------------------------------
    def build_arm(side_name, side):
        sh = (side * 0.196, -0.006, 1.345)
        el = (side * 0.222, -0.016, 1.070)
        cuff = (side * 0.218, -0.036, 1.015)
        wr = (side * 0.212, -0.082, 0.840)

        upper_parts = [
            create_ellipsoid(f"{side_name}_Shoulder", (0.054, 0.056, 0.058),
                             (side * 0.184, -0.006, 1.340),
                             segs=seg_mid, rings=seg_lo, mat=m_jacket, rgb=w_hi, bottom_shade=0.88),
            create_limb_segment(f"{side_name}_UpperSleeve", sh, el, 0.051, 0.043,
                                segs=seg_mid, mat=m_jacket, rgb=w_hi, bottom_shade=0.88),
            create_ellipsoid(f"{side_name}_Elbow", (0.042, 0.042, 0.042), el,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_jacket, rgb=w_mid, bottom_shade=0.88),
        ]
        if is_potato:
            for p in upper_parts:
                if p.data.materials and p.data.materials[0] == m_jacket:
                    remap_uvs_to_rect(p, *POTATO_JACKET_UV)
            if side == 1:
                # Embed 2-triangle facility sleeve patch directly into RightUpperArm (0 extra draw calls)
                upper_parts.append(
                    create_decal_quad(
                        "OperatorSleevePatchPotatoQuad",
                        0.056,
                        0.066,
                        (0.258, -0.010, 1.235),
                        (0, math.radians(-6), 0),
                        m_jacket,
                        POTATO_PATCH_UV,
                        facing="side_pos_x",
                    )
                )

        upper_arm = join_objects(upper_parts, f"{side_name}UpperArm", pivot_world=sh)
        upper_arm.parent = spine
        upper_arm.location = Vector(sh) - Vector((0, 0, 1.00))

        # Facility Sleeve Patch on +X outer sleeve (Ultra/Medium/Low standalone; Potato uses atlas quad above)
        if side == 1 and not is_potato:
            patch_world = Vector((0.256, -0.010, 1.235))
            patch = create_box(
                "OperatorSleevePatch",
                (0.005, 0.056, 0.066),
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

        # Forearm (elbow -> wrist) with rolled utility jacket cuff & exposed natural forearm
        forearm_parts = [
            create_taper_cyl(f"{side_name}_RolledCuff", 0.048, 0.045, 0.058, seg_mid,
                             cuff, rot=(math.radians(14), 0, 0), mat=m_jacket, rgb=w_low, bottom_shade=0.86),
            create_limb_segment(f"{side_name}_ForearmSkin", cuff, wr, 0.035, 0.026,
                                segs=seg_mid, mat=m_skin, rgb=w_hi, bottom_shade=0.88),
            create_ellipsoid(f"{side_name}_WristCap", (0.025, 0.023, 0.022), wr,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.88),
        ]
        # Subtle vintage wristwatch on left wrist (Ultra & Medium only)
        if side == -1 and include_secondary:
            forearm_parts.extend([
                create_taper_cyl("WristwatchStrap", 0.0285, 0.0285, 0.016, seg_lo,
                                 (-0.213, -0.077, 0.858), rot=(math.radians(14), 0, 0),
                                 mat=m_belt, rgb=w_mid),
                create_box("WristwatchFace", (0.016, 0.020, 0.008), (-0.236, -0.079, 0.858),
                           rot=(math.radians(14), math.radians(82), 0), bevel=0.001,
                           mat=m_metal, rgb=w_hi),
            ])
        if is_potato:
            for p in forearm_parts:
                if p.data.materials and p.data.materials[0] == m_jacket:
                    remap_uvs_to_rect(p, *POTATO_JACKET_UV)

        forearm = join_objects(forearm_parts, f"{side_name}Forearm", pivot_world=el)
        forearm.parent = upper_arm
        forearm.location = Vector(el) - Vector(sh)

        # Independent Wrist-Pivoted Hand (LeftHand / RightHand)
        hand_parts = [
            create_ellipsoid(f"{side_name}_Palm", (0.021, 0.034, 0.041),
                             (side * 0.208, -0.095, 0.796),
                             rot=(math.radians(14), 0, side * math.radians(-6)),
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.88),
        ]
        if include_secondary:
            hand_parts.extend([
                create_limb_segment(f"{side_name}_Thumb",
                                    (side * 0.195, -0.092, 0.804),
                                    (side * 0.181, -0.115, 0.774),
                                    0.009, 0.007, segs=6, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
                create_limb_segment(f"{side_name}_FingersIndexMid",
                                    (side * 0.201, -0.104, 0.775),
                                    (side * 0.195, -0.118, 0.728),
                                    0.014, 0.009, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88),
                create_limb_segment(f"{side_name}_FingersRingPinky",
                                    (side * 0.215, -0.100, 0.777),
                                    (side * 0.211, -0.112, 0.734),
                                    0.012, 0.008, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88),
            ])
        else:
            hand_parts.extend([
                create_limb_segment(f"{side_name}_ThumbSimple",
                                    (side * 0.196, -0.093, 0.804),
                                    (side * 0.183, -0.113, 0.776),
                                    0.009, 0.007, segs=5, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
                create_limb_segment(f"{side_name}_FingersSimple",
                                    (side * 0.208, -0.102, 0.776),
                                    (side * 0.204, -0.114, 0.732),
                                    0.016, 0.011, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88),
            ])

        hand = join_objects(hand_parts, f"{side_name}Hand", pivot_world=wr)
        hand.parent = forearm
        hand.location = Vector(wr) - Vector(el)

    build_arm("Left", -1)
    build_arm("Right", 1)

    # ------------------------------------------------------------
    # 6. LEGS — Durable facility utility trousers + practical work boots
    #    Grounded strictly at z = 0.000
    # ------------------------------------------------------------
    def build_leg(side_name, side):
        x = side * 0.096
        hip = (x, 0.0, 0.84)
        knee = (x, -0.010, 0.45)
        ankle = (x, 0.006, 0.112)

        thigh_parts = [
            create_limb_segment(f"{side_name}_Thigh", hip, knee, 0.080, 0.060,
                                segs=seg_mid, mat=m_trousers, rgb=w_hi),
            create_ellipsoid(f"{side_name}_Knee", (0.060, 0.060, 0.054), knee,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_trousers, rgb=w_mid),
        ]
        if include_secondary:
            # Subtle utility cargo side pocket on outer thigh
            thigh_parts.append(
                create_box(f"{side_name}_UtilityPocket", (0.016, 0.078, 0.105),
                           (x + side * 0.072, -0.006, 0.640),
                           bevel=0.003, mat=m_trousers, rgb=w_low, smooth=True)
            )

        thigh = join_objects(thigh_parts, f"{side_name}Thigh", pivot_world=hip)
        thigh.parent = pelvis
        thigh.location = Vector(hip) - Vector((0, 0, 0.88))

        shin_parts = [
            create_limb_segment(f"{side_name}_Shin", knee, ankle, 0.057, 0.046,
                                segs=seg_mid, mat=m_trousers, rgb=w_mid),
            create_taper_cyl(f"{side_name}_PantCuff", 0.052, 0.050, 0.042, seg_lo,
                             (x, 0.002, 0.145), mat=m_trousers, rgb=w_low),
            # Practical Cold-War work boot shaft, vamp, and lugged sole grounded at z = 0.000
            create_taper_cyl(f"{side_name}_BootShaft", 0.047, 0.046, 0.092, seg_lo,
                             (x, 0.002, 0.088), mat=m_boots, rgb=w_mid),
            create_box(f"{side_name}_BootSole", (0.094, 0.226, 0.028),
                       (x, -0.042, 0.014), bevel=0.004 if include_secondary else 0.0,
                       mat=m_sole, rgb=w_hi, smooth=False),
            create_ellipsoid(f"{side_name}_BootVamp", (0.046, 0.092, 0.032),
                             (x, -0.064, 0.042), segs=seg_lo, rings=max(4, seg_lo - 2),
                             mat=m_boots, rgb=w_mid),
        ]
        shin = join_objects(shin_parts, f"{side_name}Shin", pivot_world=knee)
        shin.parent = thigh
        shin.location = Vector(knee) - Vector(hip)

    build_leg("Left", -1)
    build_leg("Right", 1)

    export_glb(f"default_operator_{lod_name}.glb")


if __name__ == "__main__":
    build_default_operator_lod("ultra", seg_hi=18, seg_mid=14, seg_lo=10, include_secondary=True, include_facial_nodes=True)
    build_default_operator_lod("medium", seg_hi=12, seg_mid=10, seg_lo=8, include_secondary=True, include_facial_nodes=True)
    build_default_operator_lod("low", seg_hi=10, seg_mid=8, seg_lo=6, include_secondary=False, include_facial_nodes=False)
    build_default_operator_lod("potato", seg_hi=8, seg_mid=6, seg_lo=6, include_secondary=False, include_facial_nodes=False)
    print("All 4 Default Operator LOD models built successfully.")
