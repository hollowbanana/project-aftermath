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


def add_uv_and_vcol(obj, base_rgb, bottom_shade=0.84, top_shade=1.06, noise_amp=0.016,
                    smooth=True, uv_mode="box"):
    """
    uv_mode:
      - "box": tri-planar UV for procedural fabric/skin bump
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
            up_boost = 0.032 * loop.vert.normal.z
            h = math.sin(co.x * 29.3 + co.y * 31.7 + co.z * 41.1) * noise_amp
            s = max(0.48, min(1.15, shade + up_boost + h))
            r = max(0.0, min(1.0, base_rgb[0] * s))
            g = max(0.0, min(1.0, base_rgb[1] * s))
            b = max(0.0, min(1.0, base_rgb[2] * s))
            loop[col_layer] = (r, g, b, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_sculpted_head(name, center=(0.0, -0.012, 1.630), segs=24, rings=18, mat=None):
    """
    Single unified anatomical sculpted head mesh for Dr. Aris Thorne:
    - Lean oval-heart cranial proportions matching the reference photograph
    - Defined cheekbones lifted slightly by his warm confident smile
    - Clean tapering jawline and gently rounded, slightly prominent chin
    - Gentle orbital sockets and brow ridge seated naturally behind his large glasses
    - Subtle healthy warm skin vertex shading (composed, trustworthy senior scientist)
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)

    cx, cy, cz = center
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Slightly lean, elongated oval head proportions from reference
        x = nx * 0.083
        y = ny * 0.102
        z = nz * 0.119

        # Front of face is ny < 0
        front = max(0.0, -ny)

        # Balanced upper cranium
        if nz > 0.28:
            x *= 1.0 + 0.03 * (nz - 0.28)
            if ny > 0:
                y *= 1.04

        # High, warm cheekbones (lifted slightly from smile)
        cheek_z = math.exp(-((nz + 0.03) / 0.22) ** 2)
        cheek_x = math.exp(-((abs(nx) - 0.58) / 0.26) ** 2)
        cheek_bump = cheek_z * cheek_x * front
        x += math.copysign(0.0062 * cheek_bump, nx)
        y -= 0.0072 * cheek_bump

        # Clean oval-tapered jawline & gently rounded prominent chin (nz < -0.14)
        if nz < -0.14:
            jaw_t = min(1.0, (-0.14 - nz) / 0.86)
            x *= (1.0 - 0.37 * (jaw_t ** 1.32))
            chin_center = math.exp(-(nx / 0.36) ** 2) * front
            y -= 0.0145 * jaw_t * chin_center
            z -= 0.0055 * (jaw_t ** 1.6) * chin_center
            if ny > 0.05:
                y *= (1.0 - 0.38 * jaw_t)

        # Gentle orbital socket indentation around eyes (nz ~ 0.08, |nx| ~ 0.34)
        eye_z = math.exp(-((nz - 0.08) / 0.13) ** 2)
        eye_x = math.exp(-((abs(nx) - 0.34) / 0.18) ** 2)
        y += 0.0065 * eye_z * eye_x * (front ** 1.5)

        # Subtle brow ridge above eyes (nz ~ 0.24)
        brow_z = math.exp(-((nz - 0.24) / 0.10) ** 2)
        brow_x = math.exp(-(nx / 0.64) ** 2)
        y -= 0.0042 * brow_z * brow_x * (front ** 1.5)

        # Gentle mouth / smile crease recess around lower face (nz ~ -0.44)
        mouth_z = math.exp(-((nz + 0.44) / 0.11) ** 2)
        mouth_x = math.exp(-(nx / 0.34) ** 2)
        y += 0.0038 * mouth_z * mouth_x * (front ** 1.6)

        # Subtle nasolabial smile folds flanking mouth corners
        fold_z = math.exp(-((nz + 0.30) / 0.18) ** 2)
        fold_x = math.exp(-((abs(nx) - 0.36) / 0.10) ** 2)
        y += 0.0022 * fold_z * fold_x * (front ** 1.5)

        # Smooth natural forehead slope
        if nz > 0.34 and front > 0.45:
            y += 0.0035 * (front - 0.45) * min(1.0, (nz - 0.34) * 2.0)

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

            # Healthy, composed warm complexion (no fatigue bands)
            r, g, b = 0.97, 0.95, 0.94
            if ly < -0.06:
                # Subtle healthy warmth on cheeks & nose bridge
                cheek_warm = math.exp(-((lz + 0.008) / 0.024) ** 2) * math.exp(-((abs(lx) - 0.036) / 0.022) ** 2)
                r += 0.028 * cheek_warm
                g -= 0.010 * cheek_warm
                b -= 0.014 * cheek_warm

                # Gentle smile-crease shading at mouth corners
                fold_shade = math.exp(-((lz + 0.038) / 0.020) ** 2) * math.exp(-((abs(lx) - 0.030) / 0.011) ** 2)
                r -= 0.045 * fold_shade
                g -= 0.052 * fold_shade
                b -= 0.048 * fold_shade

            # Soft under-chin ambient occlusion
            if lz < -0.078:
                occ = min(1.0, (-0.078 - lz) / 0.045)
                r -= 0.08 * occ
                g -= 0.09 * occ
                b -= 0.09 * occ

            loop[col_layer] = (
                max(0.5, min(1.0, r)),
                max(0.5, min(1.0, g)),
                max(0.5, min(1.0, b)),
                1.0,
            )

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_loft(name, rings, mat=None, rgb=(0.5, 0.5, 0.5), segs=12,
                cap_bottom=True, cap_top=True, bottom_shade=0.84, top_shade=1.06, smooth=True):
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


def create_limb_segment(name, p0, p1, r0, r1, rx_scale=1.0, segs=10, mat=None, rgb=(0.5, 0.5, 0.5), bottom_shade=0.84):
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


def create_curved_smile_arc(name, center, width, height, depth, curve_y, upward_smile, segs=8,
                            mat=None, rgb=(0.95, 0.95, 0.95), smooth=True):
    """
    Build a smooth curved lip or tooth arc following the lower-face curvature,
    with upward-turning mouth corners for Dr. Thorne's signature confident smile.
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    cx, cy, cz = center
    hw = width * 0.5
    hh = height * 0.5
    hd = depth * 0.5

    ring_verts = []
    for i in range(segs + 1):
        t = (i / segs) * 2.0 - 1.0  # -1..+1
        t2 = t * t
        taper = max(0.28, 1.0 - 0.65 * t2)
        px = cx + t * hw
        py = cy + curve_y * t2
        pz = cz + upward_smile * t2
        cur_h = hh * taper
        cur_d = hd * taper
        v_top = bm.verts.new((px, py - cur_d * 0.35, pz + cur_h))
        v_front = bm.verts.new((px, py - cur_d, pz))
        v_bot = bm.verts.new((px, py - cur_d * 0.35, pz - cur_h))
        v_back = bm.verts.new((px, py + cur_d * 0.65, pz))
        ring_verts.append((v_top, v_front, v_bot, v_back))

    for i in range(segs):
        a = ring_verts[i]
        b = ring_verts[i + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm.faces.new((a[k], b[k], b[nk], a[nk]))

    # Cap ends
    bm.faces.new((ring_verts[0][0], ring_verts[0][3], ring_verts[0][2], ring_verts[0][1]))
    bm.faces.new((ring_verts[-1][0], ring_verts[-1][1], ring_verts[-1][2], ring_verts[-1][3]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, bottom_shade=0.90, top_shade=1.04, smooth=smooth)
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
# DR. ARIS THORNE — Principal Scientist, CHIMERA-0 (~1.79m)
# 1980s-1990s Cold-War Underground Research Facility Aesthetic
# Front faces -Y in Blender (+Z in Three.js)
# Grounded strictly at z = 0.000
# ============================================================
def build_thorne_lod(lod_name, seg_hi, seg_mid, seg_lo, include_secondary=True, include_facial_nodes=True):
    clear_scene()

    is_potato = (lod_name == "potato")
    # 512x512 Potato shared coat+decal atlas UV rectangles in Blender UV space (v=1 is canvas top)
    POTATO_COAT_UV = (0.06, 0.56, 0.44, 0.94)
    POTATO_BACK_UV = (264.0 / 512.0, 1.0 - 218.0 / 512.0, 504.0 / 512.0, 1.0 - 38.0 / 512.0)
    POTATO_PATCH_UV = (8.0 / 512.0, 1.0 - 504.0 / 512.0, 248.0 / 512.0, 1.0 - 264.0 / 512.0)

    # Materials (mapped by exact name in src/thorneCharacter.ts)
    m_skin = make_mat("ThorneSkin", roughness=0.68, metallic=0.02)
    m_lips = make_mat("ThorneLips", roughness=0.58, metallic=0.02)
    m_teeth = make_mat("ThorneTeeth", roughness=0.22, metallic=0.02)
    m_hair_base = make_mat("ThorneHairBase", roughness=0.62, metallic=0.04)
    m_hair_hi = make_mat("ThorneHairHighlight", roughness=0.58, metallic=0.04)
    m_eye_sclera = make_mat("ThorneEyeSclera", roughness=0.22, metallic=0.02)
    m_eye_iris = make_mat("ThorneEyeIris", roughness=0.16, metallic=0.04)
    m_glasses_frame = make_mat("ThorneGlassesFrame", roughness=0.18, metallic=0.08)
    m_glasses_lens = make_mat("ThorneGlassesLens", roughness=0.08, metallic=0.12)
    m_labcoat = make_mat("ThorneLabCoatAtlas" if is_potato else "ThorneLabCoat", roughness=0.86, metallic=0.02)
    m_shirt = make_mat("ThorneShirt", roughness=0.84, metallic=0.02)
    m_tie = make_mat("ThorneTie", roughness=0.58, metallic=0.05)
    m_trousers = make_mat("ThorneTrousers", roughness=0.86, metallic=0.02)
    m_shoes = make_mat("ThorneShoes", roughness=0.54, metallic=0.08)
    m_sole = make_mat("ThorneShoeSole", roughness=0.88, metallic=0.02)
    m_belt = make_mat("ThorneBelt", roughness=0.50, metallic=0.12)
    m_metal = make_mat("ThorneMetal", roughness=0.30, metallic=0.72)
    m_badge = make_mat("ThorneBadge", roughness=0.28, metallic=0.04, use_vcol=False)
    m_back_mark = make_mat("ThorneBackMarking", roughness=0.88, metallic=0.02, use_vcol=False)
    m_sleeve_patch = make_mat("ThorneSleevePatch", roughness=0.84, metallic=0.02, use_vcol=False)

    w_hi = (0.97, 0.97, 0.97)
    w_mid = (0.90, 0.90, 0.90)
    w_low = (0.82, 0.82, 0.82)

    root = bpy.data.objects.new("ThorneRoot", None)
    bpy.context.collection.objects.link(root)

    # ------------------------------------------------------------
    # 1. PELVIS (pivot at (0, 0, 0.88))
    #    Dark charcoal professional trousers, leather belt, flush tailored lab coat lower skirt
    # ------------------------------------------------------------
    pelvis_parts = [
        create_loft("PelvisTrousers", [
            (0.0, 0.002, 0.78, 0.150, 0.102),
            (0.0, 0.000, 0.88, 0.158, 0.108),
            (0.0, -0.002, 0.96, 0.156, 0.106),
        ], mat=m_trousers, rgb=w_hi, segs=seg_hi),
        create_loft("WaistBelt", [
            (0.0, -0.001, 0.935, 0.162, 0.112),
            (0.0, -0.001, 0.972, 0.160, 0.111),
        ], mat=m_belt, rgb=w_mid, segs=seg_mid),
        # Flush tailored senior scientist lab coat lower skirt (tucked cleanly into upper coat waist)
        create_box("CoatSkirtBack", (0.286, 0.022, 0.340), (0.0, 0.098, 0.785),
                   rot=(math.radians(-2.5), 0, 0), bevel=0.006 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_mid, smooth=True, bottom_shade=0.88),
        create_box("CoatSkirtSideL", (0.024, 0.188, 0.336), (-0.156, 0.004, 0.785),
                   rot=(0, math.radians(-2.5), 0), bevel=0.006 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        create_box("CoatSkirtSideR", (0.024, 0.188, 0.336), (0.156, 0.004, 0.785),
                   rot=(0, math.radians(2.5), 0), bevel=0.006 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        create_box("CoatSkirtFrontL", (0.104, 0.024, 0.340), (-0.112, -0.098, 0.785),
                   rot=(0, 0, math.radians(-7)), bevel=0.005 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        create_box("CoatSkirtFrontR", (0.104, 0.024, 0.340), (0.112, -0.098, 0.785),
                   rot=(0, 0, math.radians(7)), bevel=0.005 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
    ]
    if include_secondary:
        pelvis_parts.extend([
            create_box("BeltBuckle", (0.040, 0.014, 0.030), (0.0, -0.114, 0.953),
                       bevel=0.003, mat=m_metal, rgb=w_hi),
            create_box("CoatHipPocketL", (0.012, 0.098, 0.116), (-0.171, -0.018, 0.795),
                       rot=(0, math.radians(-2.5), 0), bevel=0.003, mat=m_labcoat, rgb=w_mid, bottom_shade=0.88),
            create_box("CoatHipPocketR", (0.012, 0.098, 0.116), (0.171, -0.018, 0.795),
                       rot=(0, math.radians(2.5), 0), bevel=0.003, mat=m_labcoat, rgb=w_mid, bottom_shade=0.88),
        ])
    if is_potato:
        for p in pelvis_parts:
            if p.data.materials and p.data.materials[0] == m_labcoat:
                remap_uvs_to_rect(p, *POTATO_COAT_UV)
    pelvis = join_objects(pelvis_parts, "Pelvis", pivot_world=(0, 0, 0.88))
    pelvis.parent = root

    # ------------------------------------------------------------
    # 2. SPINE / UPPER TORSO (pivot at (0, 0, 1.00))
    #    Tailored slightly worn white senior scientist lab coat over dark dress shirt & tie
    # ------------------------------------------------------------
    spine_parts = [
        # Dark professional collared shirt torso
        create_loft("DressShirtTorso", [
            (0.0, -0.004, 0.95, 0.152, 0.105),
            (0.0, -0.008, 1.09, 0.160, 0.112),
            (0.0, -0.012, 1.23, 0.178, 0.116),
            (0.0, -0.012, 1.35, 0.188, 0.114),
            (0.0, -0.006, 1.43, 0.104, 0.084),
        ], mat=m_shirt, rgb=w_hi, segs=seg_hi),
        # Dark professional tie (proud of chest contour, clean silhouette across ALL LODs)
        create_box("TieKnot", (0.026, 0.018, 0.028), (0.0, -0.104, 1.396),
                   rot=(math.radians(14), 0, 0), bevel=0.003 if include_secondary else 0.0,
                   mat=m_tie, rgb=w_hi, smooth=True),
        create_box("TieBladeUpper", (0.036, 0.014, 0.175), (0.0, -0.129, 1.300),
                   rot=(math.radians(-6), 0, 0), bevel=0.003 if include_secondary else 0.0,
                   mat=m_tie, rgb=w_mid, smooth=True),
        create_box("TieBladeLower", (0.042, 0.014, 0.210), (0.0, -0.125, 1.125),
                   rot=(math.radians(3), 0, 0), bevel=0.003 if include_secondary else 0.0,
                   mat=m_tie, rgb=w_mid, smooth=True),
        # Lab coat outer shell (back + sides + shoulders)
        create_loft("LabCoatBackShell", [
            (0.0, 0.008, 0.94, 0.172, 0.110),
            (0.0, 0.006, 1.10, 0.176, 0.112),
            (0.0, 0.004, 1.25, 0.194, 0.115),
            (0.0, 0.000, 1.37, 0.206, 0.112),
            (0.0, -0.002, 1.42, 0.178, 0.098),
            (0.0, -0.002, 1.455, 0.104, 0.084),
        ], mat=m_labcoat, rgb=w_hi, segs=seg_hi, bottom_shade=0.88),
        # Open tailored front lab coat panels framing dark shirt + tie
        create_box("LabCoatFrontL", (0.114, 0.032, 0.460), (-0.108, -0.104, 1.180),
                   rot=(0, 0, math.radians(-9)), bevel=0.008 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        create_box("LabCoatFrontR", (0.114, 0.032, 0.460), (0.108, -0.104, 1.180),
                   rot=(0, 0, math.radians(9)), bevel=0.008 if include_secondary else 0.0,
                   mat=m_labcoat, rgb=w_hi, smooth=True, bottom_shade=0.88),
        # Crisp folded lab coat collar around neck
        create_loft("LabCoatCollar", [
            (0.0, 0.000, 1.415, 0.100, 0.092),
            (0.0, 0.004, 1.474, 0.086, 0.080),
        ], mat=m_labcoat, rgb=w_mid, segs=seg_mid, cap_top=False, bottom_shade=0.88),
    ]

    if include_secondary:
        spine_parts.extend([
            # Crisp dress-shirt collar band + angled collar points framing tie knot
            create_loft("ShirtCollarBand", [
                (0.0, -0.008, 1.400, 0.068, 0.066),
                (0.0, -0.010, 1.438, 0.062, 0.062),
            ], mat=m_shirt, rgb=w_mid, segs=seg_mid, cap_top=False),
            create_box("ShirtCollarL", (0.040, 0.010, 0.036), (-0.030, -0.096, 1.402),
                       rot=(math.radians(18), math.radians(-12), math.radians(-26)), bevel=0.002,
                       mat=m_shirt, rgb=w_hi, smooth=True),
            create_box("ShirtCollarR", (0.040, 0.010, 0.036), (0.030, -0.096, 1.402),
                       rot=(math.radians(18), math.radians(12), math.radians(26)), bevel=0.002,
                       mat=m_shirt, rgb=w_hi, smooth=True),
            # Silver tie bar sitting cleanly on front of tie blade
            create_box("TieBar", (0.038, 0.006, 0.007), (0.0, -0.138, 1.242),
                       bevel=0.001, mat=m_metal, rgb=w_hi),
            # Tailored notched lab coat lapels
            create_box("CoatLapelL", (0.042, 0.014, 0.225), (-0.070, -0.118, 1.320),
                       rot=(math.radians(4), math.radians(-8), math.radians(-9)), bevel=0.003,
                       mat=m_labcoat, rgb=w_mid, smooth=True, bottom_shade=0.90),
            create_box("CoatLapelR", (0.042, 0.014, 0.225), (0.070, -0.118, 1.320),
                       rot=(math.radians(4), math.radians(8), math.radians(9)), bevel=0.003,
                       mat=m_labcoat, rgb=w_mid, smooth=True, bottom_shade=0.90),
            # Left chest pocket (+X) + two clipped executive pens beside badge
            create_box("LabChestPocketL", (0.078, 0.012, 0.086), (0.112, -0.120, 1.268),
                       rot=(0, 0, math.radians(9)), bevel=0.003, mat=m_labcoat, rgb=w_mid, bottom_shade=0.90),
            create_taper_cyl("PocketPen1", 0.0040, 0.0034, 0.052, 6,
                             (0.146, -0.120, 1.310), rot=(0, math.radians(-6), 0),
                             mat=m_metal, rgb=w_hi),
            create_taper_cyl("PocketPen2", 0.0038, 0.0032, 0.046, 6,
                             (0.156, -0.118, 1.306), rot=(0, math.radians(-8), 0),
                             mat=m_tie, rgb=w_mid),
            # Tailored coat buttons
            create_ellipsoid("CoatBtn1", (0.007, 0.0035, 0.007), (-0.058, -0.121, 1.17),
                             segs=6, rings=4, mat=m_belt, rgb=w_mid),
            create_ellipsoid("CoatBtn2", (0.007, 0.0035, 0.007), (-0.058, -0.120, 1.07),
                             segs=6, rings=4, mat=m_belt, rgb=w_mid),
            create_ellipsoid("CoatBtn3", (0.007, 0.0035, 0.007), (-0.058, -0.118, 0.97),
                             segs=6, rings=4, mat=m_belt, rgb=w_mid),
        ])

    if is_potato:
        for p in spine_parts:
            if p.data.materials and p.data.materials[0] == m_labcoat:
                remap_uvs_to_rect(p, *POTATO_COAT_UV)
        spine_parts.append(
            create_decal_quad(
                "BackMarkingPotatoQuad",
                0.142,
                0.088,
                (0.0, 0.126, 1.298),
                (math.radians(-3), 0, 0),
                m_labcoat,
                POTATO_BACK_UV,
                facing="back",
            )
        )

    spine = join_objects(spine_parts, "Spine", pivot_world=(0, 0, 1.00))
    spine.parent = pelvis
    spine.location = Vector((0, 0, 1.00)) - pelvis.location

    # Readable upright CHIMERA-0 Principal Scientist ID Badge clipped to chest pocket (+X)
    badge_pos = Vector((0.106, -0.131, 1.268))
    badge = create_box(
        "ChimeraBadge",
        (0.066, 0.005, 0.092),
        tuple(badge_pos),
        rot=(0, 0, math.radians(9)),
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
    badge.location = badge_pos - Vector((0, 0, 1.00))

    # Subtle upper-back facility marking ("CHIMERA-0 / RESEARCH DIR.") on Ultra/Medium/Low
    if not is_potato:
        back_pos = Vector((0.0, 0.125, 1.298))
        back_mark = create_box(
            "BackMarking",
            (0.142, 0.004, 0.088),
            tuple(back_pos),
            rot=(math.radians(-3), 0, 0),
            bevel=0.0,
            mat=m_back_mark,
            rgb=(1.0, 1.0, 1.0),
            smooth=False,
            uv_mode="planar_back",
        )
        back_mark.parent = spine
        back_mark.location = back_pos - Vector((0, 0, 1.00))

    # ------------------------------------------------------------
    # 3. NECK (pivot at (0, 0, 1.45)) — tapers smoothly up into skull base
    # ------------------------------------------------------------
    neck_parts = [
        create_loft("NeckCore", [
            (0.0, -0.006, 1.40, 0.058, 0.056),
            (0.0, -0.008, 1.475, 0.049, 0.049),
            (0.0, -0.010, 1.560, 0.044, 0.044),
        ], mat=m_skin, rgb=w_mid, segs=seg_mid, bottom_shade=0.86),
    ]
    neck = join_objects(neck_parts, "Neck", pivot_world=(0, 0, 1.45))
    neck.parent = spine
    neck.location = Vector((0, 0, 1.45)) - Vector((0, 0, 1.00))

    # ------------------------------------------------------------
    # 4. HEAD (pivot at (0, -0.010, 1.51))
    #    Sculpted likeness from reference photo:
    #    - Short, slightly messy dark-brown hair (layered natural tousled tufts)
    #    - Large translucent gray rectangular glasses
    #    - Recognizable facial proportions & warm confident toothy smile
    # ------------------------------------------------------------
    head_pivot = (0.0, -0.010, 1.51)
    head_segs = max(16, seg_hi + 6) if include_secondary else max(12, seg_hi)
    head_rings = max(14, seg_mid + 4) if include_secondary else max(8, seg_mid)

    head_parts = [
        # Unified anatomical sculpted face & cranium
        create_sculpted_head("SculptedHead", center=(0.0, -0.012, 1.630),
                             segs=head_segs, rings=head_rings, mat=m_skin),
        # Straight natural nose with soft rounded tip matching reference
        create_taper_cyl("NoseBridge", 0.0112, 0.0072, 0.040, max(6, seg_lo),
                         (0.0, -0.111, 1.621), rot=(math.radians(-15), 0, 0),
                         mat=m_skin, rgb=w_hi, bottom_shade=0.90),
        create_ellipsoid("NoseTip", (0.0128, 0.0112, 0.0090), (0.0, -0.117, 1.602),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_hi, bottom_shade=0.90),
        # Ears
        create_ellipsoid("EarL", (0.010, 0.018, 0.030), (-0.082, -0.014, 1.624),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.86),
        create_ellipsoid("EarR", (0.010, 0.018, 0.030), (0.082, -0.014, 1.624),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid, bottom_shade=0.86),

        # Intelligent, warm dark-hazel/green-brown eyes (clearly visible behind translucent gray glasses)
        create_ellipsoid("EyeScleraL", (0.0145, 0.0085, 0.0076), (-0.031, -0.104, 1.638),
                         rot=(0, 0, math.radians(-3)), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_eye_sclera, rgb=(0.97, 0.96, 0.94)),
        create_ellipsoid("EyeScleraR", (0.0145, 0.0085, 0.0076), (0.031, -0.104, 1.638),
                         rot=(0, 0, math.radians(3)), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_eye_sclera, rgb=(0.97, 0.96, 0.94)),
        create_ellipsoid("EyeIrisL", (0.0070, 0.0052, 0.0064), (-0.031, -0.110, 1.638),
                         segs=max(6, seg_lo), rings=4, mat=m_eye_iris, rgb=(0.24, 0.28, 0.24)),
        create_ellipsoid("EyeIrisR", (0.0070, 0.0052, 0.0064), (0.031, -0.110, 1.638),
                         segs=max(6, seg_lo), rings=4, mat=m_eye_iris, rgb=(0.24, 0.28, 0.24)),

        # --------------------------------------------------------
        # SHORT, SLIGHTLY MESSY DARK-BROWN HAIR (ALL 4 LODs!)
        # Layered organic tousled crown & choppy hairline (zero horn pegs!)
        # --------------------------------------------------------
        create_ellipsoid("HairCrownMain", (0.088, 0.105, 0.076), (0.0, -0.002, 1.694),
                         segs=seg_hi, rings=seg_mid, mat=m_hair_base, rgb=w_hi),
        create_ellipsoid("HairBackCrown", (0.084, 0.072, 0.082), (0.0, 0.044, 1.646),
                         segs=seg_mid, rings=seg_lo, mat=m_hair_base, rgb=w_mid),
        create_ellipsoid("HairNapeShort", (0.068, 0.042, 0.052), (0.0, 0.054, 1.590),
                         rot=(math.radians(10), 0, 0), segs=seg_mid, rings=seg_lo,
                         mat=m_hair_base, rgb=w_low),
        # Short neatly tapered sides above ears
        create_ellipsoid("HairSideL", (0.017, 0.048, 0.054), (-0.080, 0.002, 1.656),
                         rot=(math.radians(6), math.radians(-8), 0), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_hair_base, rgb=w_mid),
        create_ellipsoid("HairSideR", (0.017, 0.048, 0.054), (0.080, 0.002, 1.656),
                         rot=(math.radians(6), math.radians(8), 0), segs=seg_lo, rings=max(4, seg_lo - 2),
                         mat=m_hair_base, rgb=w_mid),
        # Natural tousled top-front locks (swept slightly messy & textured across crown)
        create_ellipsoid("HairTousleL", (0.038, 0.046, 0.024), (-0.040, -0.048, 1.734),
                         rot=(math.radians(16), math.radians(-14), math.radians(-12)),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_hair_hi, rgb=w_hi),
        create_ellipsoid("HairTousleC1", (0.044, 0.050, 0.026), (-0.006, -0.044, 1.744),
                         rot=(math.radians(18), math.radians(6), math.radians(8)),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_hair_base, rgb=w_hi),
        create_ellipsoid("HairTousleR", (0.040, 0.046, 0.024), (0.038, -0.044, 1.732),
                         rot=(math.radians(14), math.radians(15), math.radians(14)),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_hair_hi, rgb=w_hi),
        # Choppy forward-swept hairline edge leaving forehead cleanly visible
        create_box("HairLineChoppy", (0.118, 0.026, 0.024), (0.0, -0.086, 1.703),
                   rot=(math.radians(18), 0, math.radians(-3)), bevel=0.007,
                   mat=m_hair_base, rgb=w_mid, smooth=True),
    ]

    if include_secondary:
        head_parts.extend([
            # Subtle nostril wings
            create_ellipsoid("NostrilL", (0.0062, 0.0052, 0.0042), (-0.010, -0.112, 1.601),
                             segs=6, rings=4, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
            create_ellipsoid("NostrilR", (0.0062, 0.0052, 0.0042), (0.010, -0.112, 1.601),
                             segs=6, rings=4, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
            # Layered tousled dark-brown crown & fringe locks (organic messy texture, no spikes)
            create_ellipsoid("HairLockTopL", (0.024, 0.036, 0.015), (-0.048, -0.062, 1.724),
                             rot=(math.radians(24), math.radians(-18), math.radians(-16)),
                             segs=seg_lo, rings=4, mat=m_hair_hi, rgb=w_hi),
            create_ellipsoid("HairLockTopC1", (0.026, 0.040, 0.016), (-0.016, -0.064, 1.736),
                             rot=(math.radians(26), math.radians(-6), math.radians(10)),
                             segs=seg_lo, rings=4, mat=m_hair_base, rgb=w_hi),
            create_ellipsoid("HairLockTopC2", (0.026, 0.038, 0.016), (0.018, -0.062, 1.734),
                             rot=(math.radians(22), math.radians(10), math.radians(-8)),
                             segs=seg_lo, rings=4, mat=m_hair_hi, rgb=w_hi),
            create_ellipsoid("HairLockTopR", (0.024, 0.036, 0.015), (0.048, -0.058, 1.722),
                             rot=(math.radians(20), math.radians(18), math.radians(18)),
                             segs=seg_lo, rings=4, mat=m_hair_base, rgb=w_mid),
            create_box("HairFringeTuftL", (0.026, 0.016, 0.024), (-0.046, -0.088, 1.694),
                       rot=(math.radians(16), math.radians(-8), math.radians(-10)), bevel=0.005,
                       mat=m_hair_hi, rgb=w_mid, smooth=True),
            create_box("HairFringeTuftC", (0.028, 0.016, 0.022), (0.004, -0.092, 1.696),
                       rot=(math.radians(18), 0, math.radians(5)), bevel=0.005,
                       mat=m_hair_base, rgb=w_mid, smooth=True),
            create_box("HairFringeTuftR", (0.026, 0.016, 0.024), (0.044, -0.088, 1.694),
                       rot=(math.radians(16), math.radians(8), math.radians(10)), bevel=0.005,
                       mat=m_hair_hi, rgb=w_mid, smooth=True),
            # Short natural sideburns
            create_box("SideburnL", (0.010, 0.020, 0.036), (-0.079, -0.034, 1.632),
                       bevel=0.003, mat=m_hair_base, rgb=w_low, smooth=True),
            create_box("SideburnR", (0.010, 0.020, 0.036), (0.079, -0.034, 1.632),
                       bevel=0.003, mat=m_hair_base, rgb=w_low, smooth=True),
        ])

    # ------------------------------------------------------------
    # LARGE TRANSLUCENT GRAY RECTANGULAR GLASSES (ALL 4 LODs!)
    # Matches reference photo: generous height & width, keyhole bridge,
    # translucent smoke-gray acetate frames, clear lenses, silver temple pins
    # ------------------------------------------------------------
    gz = 1.635
    gy = -0.120
    lens_w = 0.045
    lens_h = 0.033
    top_t = 0.0066
    rim_t = 0.0048
    frame_d = 0.0058

    for side in (-1, 1):
        cx = side * 0.0345
        bev = 0.0014 if include_secondary else 0.0
        head_parts.extend([
            create_box(f"GlassTop_{side}", (lens_w + rim_t * 2.2, frame_d, top_t),
                       (cx + side * 0.002, gy, gz + lens_h * 0.5 + 0.001),
                       rot=(0, 0, side * math.radians(-2)), bevel=bev,
                       mat=m_glasses_frame, rgb=w_hi, smooth=include_secondary),
            create_box(f"GlassBot_{side}", (lens_w + rim_t * 1.4, frame_d, rim_t),
                       (cx, gy, gz - lens_h * 0.5),
                       bevel=bev, mat=m_glasses_frame, rgb=w_mid, smooth=include_secondary),
            create_box(f"GlassIn_{side}", (rim_t, frame_d, lens_h),
                       (cx - side * (lens_w * 0.5 + rim_t * 0.35), gy, gz),
                       rot=(0, side * math.radians(5), 0), bevel=bev,
                       mat=m_glasses_frame, rgb=w_mid, smooth=include_secondary),
            create_box(f"GlassOut_{side}", (rim_t * 1.15, frame_d, lens_h),
                       (cx + side * (lens_w * 0.5 + rim_t * 0.45), gy, gz),
                       rot=(0, side * math.radians(-5), 0), bevel=bev,
                       mat=m_glasses_frame, rgb=w_hi, smooth=include_secondary),
            create_box(f"GlassLens_{side}", (lens_w - 0.001, 0.0022, lens_h - 0.001),
                       (cx, gy + 0.001, gz), bevel=0.0,
                       mat=m_glasses_lens, rgb=w_hi, smooth=False),
            create_box(f"GlassTemple_{side}", (0.0046, 0.112, 0.0062),
                       (side * 0.068, gy + 0.055, gz + 0.008),
                       rot=(math.radians(-3), 0, side * math.radians(-9)), bevel=bev,
                       mat=m_glasses_frame, rgb=w_mid, smooth=include_secondary),
        ])
        if include_secondary:
            head_parts.append(
                create_box(f"GlassPin_{side}", (0.0055, 0.002, 0.0045),
                           (side * 0.060, gy - 0.0030, gz + lens_h * 0.5 - 0.001),
                           bevel=0.0005, mat=m_metal, rgb=w_hi)
            )
    head_parts.append(
        create_box("GlassBridge", (0.021, frame_d, 0.0065), (0.0, gy, gz + 0.009),
                   bevel=0.001 if include_secondary else 0.0, mat=m_glasses_frame, rgb=w_hi,
                   smooth=include_secondary)
    )

    # Static brows & distinctive smile on Low/Potato (so facial identity holds across ALL 4 LODs!)
    if not include_facial_nodes:
        head_parts.extend([
            create_box("BrowStaticL", (0.030, 0.006, 0.0058), (-0.031, -0.107, 1.658),
                       rot=(0, 0, math.radians(-6)), bevel=0.0, mat=m_hair_base, rgb=w_mid),
            create_box("BrowStaticR", (0.030, 0.006, 0.0058), (0.031, -0.107, 1.658),
                       rot=(0, 0, math.radians(6)), bevel=0.0, mat=m_hair_base, rgb=w_mid),
            create_curved_smile_arc("SmileUpperLipStatic", (0.0, -0.106, 1.576),
                                    width=0.049, height=0.0048, depth=0.0055,
                                    curve_y=0.013, upward_smile=0.0052, segs=6,
                                    mat=m_lips, rgb=w_hi, smooth=True),
            create_curved_smile_arc("SmileTeethStatic", (0.0, -0.1035, 1.5705),
                                    width=0.041, height=0.0068, depth=0.0045,
                                    curve_y=0.012, upward_smile=0.0046, segs=6,
                                    mat=m_teeth, rgb=(0.95, 0.94, 0.91), smooth=True),
            create_curved_smile_arc("SmileLowerLipStatic", (0.0, -0.1055, 1.564),
                                    width=0.045, height=0.0062, depth=0.0058,
                                    curve_y=0.013, upward_smile=0.0060, segs=6,
                                    mat=m_lips, rgb=w_mid, smooth=True),
        ])

    head = join_objects(head_parts, "Head", pivot_world=head_pivot)
    head.parent = neck
    head.location = Vector(head_pivot) - Vector((0, 0, 1.45))

    # Articulated facial expression nodes (Ultra & Medium)
    if include_facial_nodes:
        def attach_face_group(objs, world_pos, node_name):
            res = join_objects(objs, node_name, pivot_world=world_pos)
            res.parent = head
            res.location = Vector(world_pos) - Vector(head_pivot)
            return res

        brow_l = create_box("LeftBrowMesh", (0.031, 0.007, 0.0058), (-0.031, -0.107, 1.658),
                            rot=(0, 0, math.radians(-6)), bevel=0.0018, mat=m_hair_base, rgb=w_mid)
        attach_face_group([brow_l], (-0.031, -0.107, 1.658), "LeftBrow")

        brow_r = create_box("RightBrowMesh", (0.031, 0.007, 0.0058), (0.031, -0.107, 1.658),
                            rot=(0, 0, math.radians(6)), bevel=0.0018, mat=m_hair_base, rgb=w_mid)
        attach_face_group([brow_r], (0.031, -0.107, 1.658), "RightBrow")

        lid_l = create_box("LeftLidMesh", (0.026, 0.005, 0.0050), (-0.031, -0.109, 1.644),
                           bevel=0.001, mat=m_skin, rgb=w_mid, bottom_shade=0.90)
        attach_face_group([lid_l], (-0.031, -0.109, 1.644), "LeftEyelid")

        lid_r = create_box("RightLidMesh", (0.026, 0.005, 0.0050), (0.031, -0.109, 1.644),
                           bevel=0.001, mat=m_skin, rgb=w_mid, bottom_shade=0.90)
        attach_face_group([lid_r], (0.031, -0.109, 1.644), "RightEyelid")

        # Signature warm confident toothy smile (articulated JawMouth for dialogue & mood shifts)
        mouth_center = (0.0, -0.1055, 1.5705)
        upper_lip = create_curved_smile_arc("SmileUpperLip", (0.0, -0.106, 1.576),
                                            width=0.050, height=0.0048, depth=0.0058,
                                            curve_y=0.0135, upward_smile=0.0055, segs=8,
                                            mat=m_lips, rgb=w_hi, smooth=True)
        teeth_band = create_curved_smile_arc("SmileTeeth", (0.0, -0.1035, 1.5705),
                                             width=0.042, height=0.0070, depth=0.0046,
                                             curve_y=0.0125, upward_smile=0.0048, segs=8,
                                             mat=m_teeth, rgb=(0.95, 0.94, 0.91), smooth=True)
        lower_lip = create_curved_smile_arc("SmileLowerLip", (0.0, -0.1055, 1.564),
                                            width=0.046, height=0.0064, depth=0.0060,
                                            curve_y=0.0135, upward_smile=0.0062, segs=8,
                                            mat=m_lips, rgb=w_mid, smooth=True)
        attach_face_group([upper_lip, teeth_band, lower_lip], mouth_center, "JawMouth")

    # ------------------------------------------------------------
    # 5. ARMS — Full-length tailored white lab coat sleeves + neat shirt cuff + sculpted hands
    # ------------------------------------------------------------
    def build_arm(side_name, side):
        sh = (side * 0.198, -0.006, 1.355)
        el = (side * 0.224, -0.016, 1.080)
        cuff = (side * 0.214, -0.072, 0.865)
        wr = (side * 0.210, -0.084, 0.832)

        upper_parts = [
            create_ellipsoid(f"{side_name}_Shoulder", (0.062, 0.062, 0.066),
                             (side * 0.192, -0.006, 1.355),
                             segs=seg_mid, rings=seg_lo, mat=m_labcoat, rgb=w_hi, bottom_shade=0.88),
            create_limb_segment(f"{side_name}_UpperSleeve", sh, el, 0.053, 0.044,
                                segs=seg_mid, mat=m_labcoat, rgb=w_hi, bottom_shade=0.88),
            create_ellipsoid(f"{side_name}_Elbow", (0.043, 0.043, 0.043), el,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_labcoat, rgb=w_mid, bottom_shade=0.88),
        ]
        if is_potato:
            for p in upper_parts:
                if p.data.materials and p.data.materials[0] == m_labcoat:
                    remap_uvs_to_rect(p, *POTATO_COAT_UV)
            if side == 1:
                upper_parts.append(
                    create_decal_quad(
                        "FacilitySleevePatchPotatoQuad",
                        0.056,
                        0.064,
                        (0.262, -0.011, 1.242),
                        (0, math.radians(-6), 0),
                        m_labcoat,
                        POTATO_PATCH_UV,
                        facing="side_pos_x",
                    )
                )

        upper_arm = join_objects(upper_parts, f"{side_name}UpperArm", pivot_world=sh)
        upper_arm.parent = spine
        upper_arm.location = Vector(sh) - Vector((0, 0, 1.00))

        # Subtle CHIMERA-0 Senior Research sleeve patch flush on +X outer sleeve (Ultra/Medium/Low)
        if side == 1 and not is_potato:
            patch_world = Vector((0.261, -0.011, 1.242))
            patch = create_box(
                "FacilitySleevePatch",
                (0.005, 0.056, 0.064),
                tuple(patch_world),
                rot=(0, math.radians(-6), 0),
                bevel=0.0,
                mat=m_sleeve_patch,
                rgb=(1.0, 1.0, 1.0),
                smooth=False,
                uv_mode="planar_side_pos_x",
            )
            patch.parent = upper_arm
            patch.location = patch_world - Vector(sh)

        # Full-length senior scientist coat sleeve down to wrist + dark dress shirt cuff peek + hand
        forearm_parts = [
            create_limb_segment(f"{side_name}_LowerSleeve", el, cuff, 0.043, 0.036,
                                segs=seg_mid, mat=m_labcoat, rgb=w_hi, bottom_shade=0.88),
            create_taper_cyl(f"{side_name}_CoatCuff", 0.038, 0.036, 0.032, seg_mid,
                             cuff, rot=(math.radians(14), 0, 0), mat=m_labcoat, rgb=w_mid, bottom_shade=0.86),
            create_taper_cyl(f"{side_name}_ShirtCuff", 0.031, 0.030, 0.022, seg_lo,
                             (side * 0.212, -0.078, 0.846), rot=(math.radians(14), 0, 0),
                             mat=m_shirt, rgb=w_mid),
            create_limb_segment(f"{side_name}_WristSkin", (side * 0.211, -0.080, 0.842), wr, 0.026, 0.024,
                                segs=seg_lo, mat=m_skin, rgb=w_hi, bottom_shade=0.88),
            create_ellipsoid(f"{side_name}_Palm", (0.021, 0.034, 0.040),
                             (side * 0.206, -0.098, 0.788),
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
                                    (side * 0.194, -0.096, 0.796),
                                    (side * 0.180, -0.118, 0.766),
                                    0.009, 0.007, segs=6, mat=m_skin, rgb=w_mid, bottom_shade=0.88),
                create_limb_segment(f"{side_name}_FingersInner",
                                    (side * 0.200, -0.106, 0.768),
                                    (side * 0.194, -0.120, 0.722),
                                    0.014, 0.009, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88),
                create_limb_segment(f"{side_name}_FingersOuter",
                                    (side * 0.214, -0.102, 0.770),
                                    (side * 0.210, -0.114, 0.728),
                                    0.012, 0.008, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88),
            ])
        else:
            forearm_parts.append(
                create_limb_segment(f"{side_name}_FingersSimple",
                                    (side * 0.206, -0.104, 0.770),
                                    (side * 0.202, -0.116, 0.726),
                                    0.016, 0.011, segs=6, mat=m_skin, rgb=w_low, bottom_shade=0.88)
            )

        forearm = join_objects(forearm_parts, f"{side_name}Forearm", pivot_world=el)
        forearm.parent = upper_arm
        forearm.location = Vector(el) - Vector(sh)

    build_arm("Left", -1)
    build_arm("Right", 1)

    # ------------------------------------------------------------
    # 6. LEGS — Dark charcoal tailored trousers + practical underground lab leather shoes
    #    Grounded strictly at z = 0.000
    # ------------------------------------------------------------
    def build_leg(side_name, side):
        x = side * 0.098
        hip = (x, 0.0, 0.84)
        knee = (x, -0.010, 0.45)
        ankle = (x, 0.006, 0.105)

        thigh_parts = [
            create_limb_segment(f"{side_name}_Thigh", hip, knee, 0.078, 0.058,
                                segs=seg_mid, mat=m_trousers, rgb=w_hi),
            create_ellipsoid(f"{side_name}_Knee", (0.058, 0.058, 0.052), knee,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_trousers, rgb=w_mid),
        ]
        thigh = join_objects(thigh_parts, f"{side_name}Thigh", pivot_world=hip)
        thigh.parent = pelvis
        thigh.location = Vector(hip) - Vector((0, 0, 0.88))

        shin_parts = [
            create_limb_segment(f"{side_name}_Shin", knee, ankle, 0.055, 0.044,
                                segs=seg_mid, mat=m_trousers, rgb=w_mid),
            create_taper_cyl(f"{side_name}_PantCuff", 0.050, 0.048, 0.038, seg_lo,
                             (x, 0.002, 0.125), mat=m_trousers, rgb=w_low),
            create_taper_cyl(f"{side_name}_ShoeCollar", 0.043, 0.044, 0.068, seg_lo,
                             (x, 0.002, 0.072), mat=m_shoes, rgb=w_mid),
            create_box(f"{side_name}_ShoeSole", (0.090, 0.222, 0.026),
                       (x, -0.041, 0.013), bevel=0.004 if include_secondary else 0.0,
                       mat=m_sole, rgb=w_hi, smooth=False),
            create_ellipsoid(f"{side_name}_ShoeVamp", (0.044, 0.090, 0.030),
                             (x, -0.064, 0.038), segs=seg_lo, rings=max(4, seg_lo - 2),
                             mat=m_shoes, rgb=w_mid),
        ]
        shin = join_objects(shin_parts, f"{side_name}Shin", pivot_world=knee)
        shin.parent = thigh
        shin.location = Vector(knee) - Vector(hip)

    build_leg("Left", -1)
    build_leg("Right", 1)

    export_glb(f"thorne_{lod_name}.glb")


if __name__ == "__main__":
    build_thorne_lod("ultra", seg_hi=18, seg_mid=14, seg_lo=10, include_secondary=True, include_facial_nodes=True)
    build_thorne_lod("medium", seg_hi=12, seg_mid=10, seg_lo=8, include_secondary=True, include_facial_nodes=True)
    build_thorne_lod("low", seg_hi=10, seg_mid=8, seg_lo=6, include_secondary=False, include_facial_nodes=False)
    build_thorne_lod("potato", seg_hi=8, seg_mid=6, seg_lo=6, include_secondary=False, include_facial_nodes=False)
    print("All 4 Dr. Aris Thorne LOD models built successfully.")
