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


def add_uv_and_vcol(obj, base_rgb, bottom_shade=0.72, top_shade=1.08, noise_amp=0.03,
                    smooth=True, planar_y_uv=False):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)

    if smooth:
        for f in bm.faces:
            f.smooth = True

    uv_layer = bm.loops.layers.uv.verify()
    xs = [v.co.x for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    xmin = min(xs) if xs else 0.0
    xmax = max(xs) if xs else 1.0
    xspan = max(xmax - xmin, 1e-4)
    zmin = min(zs) if zs else 0.0
    zmax = max(zs) if zs else 1.0
    zspan = max(zmax - zmin, 1e-4)

    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if planar_y_uv:
                u = (co.x - xmin) / xspan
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
            up_boost = 0.05 * loop.vert.normal.z
            h = math.sin(co.x * 29.3 + co.y * 31.7 + co.z * 41.1) * noise_amp
            s = max(0.35, min(1.22, shade + up_boost + h))
            r = max(0.0, min(1.0, base_rgb[0] * s))
            g = max(0.0, min(1.0, base_rgb[1] * s))
            b = max(0.0, min(1.0, base_rgb[2] * s))
            loop[col_layer] = (r, g, b, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_loft(name, rings, mat=None, rgb=(0.5, 0.5, 0.5), segs=12,
                cap_bottom=True, cap_top=True, bottom_shade=0.72, top_shade=1.08, smooth=True):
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
                     mat=None, rgb=(0.5, 0.5, 0.5), smooth=True, bottom_shade=0.76, top_shade=1.08):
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
               rgb=(0.5, 0.5, 0.5), smooth=False, planar_y_uv=False):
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
    add_uv_and_vcol(obj, rgb, smooth=smooth, planar_y_uv=planar_y_uv)
    return obj


def create_taper_cyl(name, r1, r2, depth, segs=10, loc=(0, 0, 0), rot=(0, 0, 0),
                     mat=None, rgb=(0.5, 0.5, 0.5), smooth=True):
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
    add_uv_and_vcol(obj, rgb, smooth=smooth)
    return obj


def create_limb_segment(name, p0, p1, r0, r1, rx_scale=1.0, segs=10, mat=None, rgb=(0.5, 0.5, 0.5)):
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
    add_uv_and_vcol(obj, rgb, smooth=True)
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
# VANCE (SUBJECT 04) — Realistic Cold-War Security Technician (~1.78m)
# Front faces -Y in Blender (+Z in Three.js)
# Standard articulated humanoid rig:
#   VanceRoot -> Pelvis -> Spine -> Neck -> Head (+ facial nodes)
#                       -> Spine -> LeftUpperArm -> LeftForearm
#                       -> Spine -> RightUpperArm -> RightForearm
#             -> Pelvis -> LeftThigh -> LeftShin
#             -> Pelvis -> RightThigh -> RightShin
# ============================================================
def build_vance_lod(lod_name, seg_hi, seg_mid, seg_lo, include_secondary=True, include_facial_nodes=True):
    clear_scene()

    # Named material slots — enhanced with realistic procedural PBR/canvas maps in src/vanceCharacter.ts
    m_skin = make_mat("VanceSkin", roughness=0.72, metallic=0.02)
    m_stubble = make_mat("VanceStubble", roughness=0.80, metallic=0.02)
    m_hair = make_mat("VanceHair", roughness=0.68, metallic=0.04)
    m_glasses_frame = make_mat("VanceGlassesFrame", roughness=0.48, metallic=0.14)
    m_glasses_lens = make_mat("VanceGlassesLens", roughness=0.08, metallic=0.18)
    m_eye_sclera = make_mat("VanceEyeSclera", roughness=0.22, metallic=0.02)
    m_eye_iris = make_mat("VanceEyeIris", roughness=0.18, metallic=0.04)
    m_jacket = make_mat("VanceJacket", roughness=0.86, metallic=0.03)
    m_undershirt = make_mat("VanceUndershirt", roughness=0.90, metallic=0.01)
    m_trousers = make_mat("VanceTrousers", roughness=0.90, metallic=0.02)
    m_boots = make_mat("VanceBoots", roughness=0.58, metallic=0.08)
    m_belt = make_mat("VanceBelt", roughness=0.54, metallic=0.12)
    m_badge = make_mat("VanceBadge", roughness=0.32, metallic=0.06, use_vcol=False)
    m_stencil = make_mat("VanceBackStencil", roughness=0.84, metallic=0.02, use_vcol=False)

    # Natural grayscale/tinted vertex AO values
    w_hi = (0.96, 0.96, 0.96)
    w_mid = (0.86, 0.86, 0.86)
    w_low = (0.76, 0.76, 0.76)

    root = bpy.data.objects.new("VanceRoot", None)
    bpy.context.collection.objects.link(root)

    # ------------------------------------------------------------
    # 1. PELVIS (pivot at (0, 0, 0.88))
    # ------------------------------------------------------------
    pelvis_parts = [
        create_loft("PelvisBase", [
            (0.0, 0.002, 0.78, 0.156, 0.106),
            (0.0, 0.000, 0.88, 0.166, 0.112),
            (0.0, -0.002, 0.96, 0.164, 0.110),
        ], mat=m_trousers, rgb=w_hi, segs=seg_hi),
        # Utility belt & matte buckle
        create_loft("WaistBelt", [
            (0.0, -0.001, 0.935, 0.171, 0.116),
            (0.0, -0.001, 0.980, 0.169, 0.115),
        ], mat=m_belt, rgb=w_mid, segs=seg_mid),
    ]
    if include_secondary:
        pelvis_parts.append(
            create_box("BeltBuckle", (0.048, 0.018, 0.038), (0.0, -0.118, 0.958),
                       bevel=0.004, mat=m_belt, rgb=w_hi)
        )
    pelvis = join_objects(pelvis_parts, "Pelvis", pivot_world=(0, 0, 0.88))
    pelvis.parent = root

    # ------------------------------------------------------------
    # 2. SPINE / UPPER TORSO (pivot at (0, 0, 1.00))
    #    Worn charcoal-navy security technician jacket + dark grey undershirt
    # ------------------------------------------------------------
    spine_parts = [
        # Natural realistic male torso (tapered waist -> chest -> structured shoulders -> trapezius)
        create_loft("JacketTorso", [
            (0.0, -0.002, 0.96, 0.162, 0.110),
            (0.0, -0.006, 1.06, 0.164, 0.112),
            (0.0, -0.010, 1.18, 0.188, 0.122),
            (0.0, -0.012, 1.31, 0.212, 0.124),
            (0.0, -0.008, 1.39, 0.194, 0.108),
            (0.0, -0.004, 1.44, 0.108, 0.086),
        ], mat=m_jacket, rgb=w_hi, segs=seg_hi),
        # Dark grey undershirt visible at open collar / front V
        create_ellipsoid("UndershirtChest", (0.064, 0.024, 0.115), (0.0, -0.114, 1.315),
                         rot=(math.radians(6), 0, 0), segs=seg_mid, rings=seg_lo,
                         mat=m_undershirt, rgb=w_hi),
        # Jacket standing fold-over collar
        create_loft("JacketCollar", [
            (0.0, -0.005, 1.40, 0.102, 0.094),
            (0.0, -0.003, 1.465, 0.088, 0.084),
        ], mat=m_jacket, rgb=w_mid, segs=seg_mid, cap_top=False),
    ]

    if include_secondary:
        spine_parts.extend([
            # Jacket hem band just above belt
            create_loft("JacketHem", [
                (0.0, -0.002, 0.955, 0.170, 0.116),
                (0.0, -0.003, 0.995, 0.166, 0.114),
            ], mat=m_jacket, rgb=w_mid, segs=seg_mid),
            # Front zipper placket & open lapels
            create_limb_segment("LapelL", (-0.060, -0.112, 1.41), (-0.032, -0.124, 1.21),
                                0.022, 0.016, segs=seg_lo, mat=m_jacket, rgb=w_mid),
            create_limb_segment("LapelR", (0.060, -0.112, 1.41), (0.032, -0.124, 1.21),
                                0.022, 0.016, segs=seg_lo, mat=m_jacket, rgb=w_mid),
            create_box("ZipPlacket", (0.016, 0.012, 0.23), (0.0, -0.122, 1.095),
                       bevel=0.003, mat=m_jacket, rgb=w_low),
            # Left & right utility chest pockets
            create_box("ChestPocketL", (0.072, 0.016, 0.080), (-0.092, -0.122, 1.265),
                       rot=(0, 0, math.radians(-10)), bevel=0.004, mat=m_jacket, rgb=w_mid),
            create_box("ChestPocketR", (0.072, 0.016, 0.080), (0.092, -0.122, 1.265),
                       rot=(0, 0, math.radians(10)), bevel=0.004, mat=m_jacket, rgb=w_mid),
            # Shoulder yoke / reinforced seams
            create_box("ShoulderTabL", (0.065, 0.038, 0.012), (-0.155, -0.008, 1.395),
                       rot=(0, math.radians(14), 0), bevel=0.003, mat=m_jacket, rgb=w_mid),
            create_box("ShoulderTabR", (0.065, 0.038, 0.012), (0.155, -0.008, 1.395),
                       rot=(0, math.radians(-14), 0), bevel=0.003, mat=m_jacket, rgb=w_mid),
        ])

    spine = join_objects(spine_parts, "Spine", pivot_world=(0, 0, 1.00))
    spine.parent = pelvis
    spine.location = Vector((0, 0, 1.00)) - pelvis.location

    # Readable Subject 04 Containment ID Badge (separate UV-planar mesh on left chest pocket)
    badge = create_box(
        "Subject04Badge",
        (0.062, 0.006, 0.086),
        (-0.094, -0.133, 1.268),
        rot=(0, 0, math.radians(-10)),
        bevel=0.001,
        mat=m_badge,
        rgb=(1.0, 1.0, 1.0),
        smooth=False,
        planar_y_uv=True,
    )
    bpy.ops.object.select_all(action='DESELECT')
    badge.select_set(True)
    bpy.context.view_layer.objects.active = badge
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    badge.parent = spine
    badge.location = Vector((-0.094, -0.133, 1.268)) - Vector((0, 0, 1.00))

    # Upper back "04" stencil plate (flush against upper back of jacket)
    if lod_name != "potato":
        stencil = create_box(
            "BackStencil04",
            (0.145, 0.004, 0.115),
            (0.0, 0.118, 1.275),
            rot=(math.radians(-6), 0, 0),
            bevel=0.0,
            mat=m_stencil,
            rgb=(1.0, 1.0, 1.0),
            smooth=False,
            planar_y_uv=True,
        )
        stencil.parent = spine
        stencil.location = Vector((0.0, 0.118, 1.275)) - Vector((0, 0, 1.00))

    # ------------------------------------------------------------
    # 3. NECK (pivot at (0, 0, 1.44))
    # ------------------------------------------------------------
    neck_parts = [
        create_loft("NeckCore", [
            (0.0, -0.004, 1.40, 0.066, 0.064),
            (0.0, -0.008, 1.465, 0.056, 0.056),
            (0.0, -0.012, 1.525, 0.055, 0.055),
        ], mat=m_skin, rgb=w_mid, segs=seg_mid),
    ]
    neck = join_objects(neck_parts, "Neck", pivot_world=(0, 0, 1.44))
    neck.parent = spine
    neck.location = Vector((0, 0, 1.44)) - Vector((0, 0, 1.00))

    # ------------------------------------------------------------
    # 4. HEAD (pivot at (0, -0.010, 1.50))
    #    Slightly tired male face, subtle stubble, natural dark eyes,
    #    short straight dark hair with forward fringe, matte-black rectangular glasses
    # ------------------------------------------------------------
    head_pivot = (0.0, -0.010, 1.50)
    head_parts = [
        # Cranium & forehead (crown around z=1.775m -> total height ~1.78m)
        create_ellipsoid("Cranium", (0.088, 0.106, 0.112), (0.0, -0.012, 1.635),
                         segs=seg_hi, rings=seg_mid, mat=m_skin, rgb=w_hi),
        # Upper face / cheekbones
        create_ellipsoid("Cheeks", (0.080, 0.072, 0.056), (0.0, -0.052, 1.592),
                         segs=seg_mid, rings=seg_lo, mat=m_skin, rgb=w_hi),
        # Lower jaw / chin with subtle stubble shading
        create_ellipsoid("JawStubble", (0.062, 0.068, 0.050), (0.0, -0.048, 1.545),
                         segs=seg_mid, rings=seg_lo, mat=m_stubble, rgb=w_mid),
        # Subtle chin point
        create_ellipsoid("Chin", (0.032, 0.026, 0.024), (0.0, -0.102, 1.522),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_stubble, rgb=w_mid),
        # Nose bridge & tip
        create_taper_cyl("Nose", 0.013, 0.008, 0.042, max(6, seg_lo),
                         (0.0, -0.116, 1.606), rot=(math.radians(-16), 0, 0),
                         mat=m_skin, rgb=w_hi),
        # Ears
        create_ellipsoid("EarL", (0.012, 0.019, 0.030), (-0.085, -0.014, 1.616),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid),
        create_ellipsoid("EarR", (0.012, 0.019, 0.030), (0.085, -0.014, 1.616),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid),

        # Realistic eyes (sclera + dark iris, slightly tired under-eye contour)
        create_ellipsoid("EyeScleraL", (0.015, 0.010, 0.010), (-0.032, -0.107, 1.630),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_eye_sclera, rgb=(0.95, 0.94, 0.92)),
        create_ellipsoid("EyeScleraR", (0.015, 0.010, 0.010), (0.032, -0.107, 1.630),
                         segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_eye_sclera, rgb=(0.95, 0.94, 0.92)),
        create_ellipsoid("EyeIrisL", (0.007, 0.006, 0.007), (-0.032, -0.115, 1.630),
                         segs=max(6, seg_lo), rings=4, mat=m_eye_iris, rgb=(0.24, 0.22, 0.20)),
        create_ellipsoid("EyeIrisR", (0.007, 0.006, 0.007), (0.032, -0.115, 1.630),
                         segs=max(6, seg_lo), rings=4, mat=m_eye_iris, rgb=(0.24, 0.22, 0.20)),

        # Short, straight dark hair with natural forward fringe
        create_ellipsoid("HairCrown", (0.094, 0.112, 0.092), (0.0, -0.004, 1.676),
                         segs=seg_hi, rings=seg_mid, mat=m_hair, rgb=w_hi),
        create_ellipsoid("HairBack", (0.086, 0.072, 0.082), (0.0, 0.044, 1.632),
                         segs=seg_mid, rings=seg_lo, mat=m_hair, rgb=w_mid),
        create_box("HairSideL", (0.018, 0.068, 0.074), (-0.082, -0.006, 1.652),
                   bevel=0.006, mat=m_hair, rgb=w_mid, smooth=True),
        create_box("HairSideR", (0.018, 0.068, 0.074), (0.082, -0.006, 1.652),
                   bevel=0.006, mat=m_hair, rgb=w_mid, smooth=True),
        # Natural forward fringe resting across upper forehead above glasses
        create_box("HairFringeMain", (0.142, 0.042, 0.040), (0.0, -0.092, 1.694),
                   rot=(math.radians(16), 0, math.radians(-3)), bevel=0.010, mat=m_hair, rgb=w_hi, smooth=True),
    ]

    if include_secondary:
        head_parts.extend([
            # Subtle under-eye tired shadows
            create_ellipsoid("UnderEyeL", (0.018, 0.008, 0.006), (-0.032, -0.106, 1.617),
                             segs=6, rings=4, mat=m_stubble, rgb=(0.74, 0.70, 0.72)),
            create_ellipsoid("UnderEyeR", (0.018, 0.008, 0.006), (0.032, -0.106, 1.617),
                             segs=6, rings=4, mat=m_stubble, rgb=(0.74, 0.70, 0.72)),
            # Layered fringe tufts for natural straight hair break-up
            create_box("FringeLockL", (0.046, 0.022, 0.034), (-0.044, -0.106, 1.682),
                       rot=(math.radians(18), 0, math.radians(6)), bevel=0.006, mat=m_hair, rgb=w_mid, smooth=True),
            create_box("FringeLockC", (0.052, 0.022, 0.032), (0.008, -0.109, 1.684),
                       rot=(math.radians(16), 0, math.radians(-5)), bevel=0.006, mat=m_hair, rgb=w_hi, smooth=True),
            create_box("FringeLockR", (0.044, 0.022, 0.032), (0.052, -0.104, 1.680),
                       rot=(math.radians(18), 0, math.radians(-8)), bevel=0.006, mat=m_hair, rgb=w_mid, smooth=True),
            # Short sideburn tapers
            create_box("SideburnL", (0.012, 0.024, 0.040), (-0.082, -0.038, 1.612),
                       bevel=0.003, mat=m_hair, rgb=w_low, smooth=True),
            create_box("SideburnR", (0.012, 0.024, 0.040), (0.082, -0.038, 1.612),
                       bevel=0.003, mat=m_hair, rgb=w_low, smooth=True),
        ])

    # Matte-black rectangular glasses (kept on ALL 4 LODs for unmistakable silhouette!)
    gz = 1.630
    gy = -0.126
    frame_t = 0.0055
    lens_w = 0.040
    lens_h = 0.025
    # Left & right rectangular rims (4 bars each on Ultra/Med, solid framed lenses on Low/Potato)
    if include_secondary:
        for side in (-1, 1):
            cx = side * 0.034
            head_parts.extend([
                create_box(f"GlassTop_{side}", (lens_w + frame_t * 2, 0.006, frame_t),
                           (cx, gy, gz + lens_h * 0.5), bevel=0.001, mat=m_glasses_frame, rgb=w_hi),
                create_box(f"GlassBot_{side}", (lens_w + frame_t * 2, 0.006, frame_t),
                           (cx, gy, gz - lens_h * 0.5), bevel=0.001, mat=m_glasses_frame, rgb=w_hi),
                create_box(f"GlassIn_{side}", (frame_t, 0.006, lens_h),
                           (cx - side * (lens_w * 0.5 + frame_t * 0.5), gy, gz), bevel=0.001, mat=m_glasses_frame, rgb=w_hi),
                create_box(f"GlassOut_{side}", (frame_t, 0.006, lens_h),
                           (cx + side * (lens_w * 0.5 + frame_t * 0.5), gy, gz), bevel=0.001, mat=m_glasses_frame, rgb=w_hi),
                create_box(f"GlassLens_{side}", (lens_w, 0.0025, lens_h),
                           (cx, gy + 0.001, gz), bevel=0.0, mat=m_glasses_lens, rgb=w_hi),
                # Temple arm running back to ear
                create_box(f"GlassTemple_{side}", (0.0045, 0.112, 0.005),
                           (side * 0.068, gy + 0.056, gz + 0.004),
                           rot=(0, 0, side * math.radians(-8)), bevel=0.001, mat=m_glasses_frame, rgb=w_mid),
            ])
        head_parts.append(
            create_box("GlassBridge", (0.024, 0.006, 0.005), (0.0, gy, gz + 0.004),
                       bevel=0.001, mat=m_glasses_frame, rgb=w_hi)
        )
    else:
        # Lightweight Low / Potato rectangular glasses (clear dark frame + lens silhouette)
        head_parts.extend([
            create_box("GlassFrameBar", (0.122, 0.008, 0.007), (0.0, gy, gz + 0.010),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_hi),
            create_box("GlassLensL", (0.044, 0.006, 0.026), (-0.034, gy, gz),
                       bevel=0.0, mat=m_glasses_lens, rgb=w_hi),
            create_box("GlassLensR", (0.044, 0.006, 0.026), (0.034, gy, gz),
                       bevel=0.0, mat=m_glasses_lens, rgb=w_hi),
            create_box("GlassTempleL", (0.005, 0.105, 0.005), (-0.068, gy + 0.052, gz + 0.003),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_mid),
            create_box("GlassTempleR", (0.005, 0.105, 0.005), (0.068, gy + 0.052, gz + 0.003),
                       bevel=0.0, mat=m_glasses_frame, rgb=w_mid),
        ])

    # Static brows & mouth on Low/Potato if facial nodes are omitted
    if not include_facial_nodes:
        head_parts.extend([
            create_box("BrowStaticL", (0.032, 0.008, 0.007), (-0.032, -0.114, 1.648),
                       bevel=0.0, mat=m_hair, rgb=w_mid),
            create_box("BrowStaticR", (0.032, 0.008, 0.007), (0.032, -0.114, 1.648),
                       bevel=0.0, mat=m_hair, rgb=w_mid),
            create_box("MouthStatic", (0.034, 0.008, 0.006), (0.0, -0.110, 1.556),
                       bevel=0.0, mat=m_stubble, rgb=(0.55, 0.44, 0.42)),
        ])

    head = join_objects(head_parts, "Head", pivot_world=head_pivot)
    head.parent = neck
    head.location = Vector(head_pivot) - Vector((0, 0, 1.44))

    # Optional articulated facial expression nodes (Ultra & Medium)
    if include_facial_nodes:
        def attach_face_part(obj, world_pos, node_name):
            res = join_objects([obj], node_name, pivot_world=world_pos)
            res.parent = head
            res.location = Vector(world_pos) - Vector(head_pivot)
            return res

        brow_l = create_box("LeftBrowMesh", (0.032, 0.009, 0.007), (-0.032, -0.114, 1.649),
                            rot=(0, 0, math.radians(-4)), bevel=0.002, mat=m_hair, rgb=w_mid)
        attach_face_part(brow_l, (-0.032, -0.114, 1.649), "LeftBrow")

        brow_r = create_box("RightBrowMesh", (0.032, 0.009, 0.007), (0.032, -0.114, 1.649),
                            rot=(0, 0, math.radians(4)), bevel=0.002, mat=m_hair, rgb=w_mid)
        attach_face_part(brow_r, (0.032, -0.114, 1.649), "RightBrow")

        lid_l = create_box("LeftLidMesh", (0.026, 0.006, 0.006), (-0.032, -0.115, 1.637),
                           bevel=0.001, mat=m_skin, rgb=w_mid)
        attach_face_part(lid_l, (-0.032, -0.115, 1.637), "LeftEyelid")

        lid_r = create_box("RightLidMesh", (0.026, 0.006, 0.006), (0.032, -0.115, 1.637),
                           bevel=0.001, mat=m_skin, rgb=w_mid)
        attach_face_part(lid_r, (0.032, -0.115, 1.637), "RightEyelid")

        mouth = create_box("MouthMesh", (0.036, 0.009, 0.007), (0.0, -0.111, 1.556),
                           bevel=0.002, mat=m_stubble, rgb=(0.56, 0.42, 0.40))
        attach_face_part(mouth, (0.0, -0.111, 1.556), "JawMouth")

    # ------------------------------------------------------------
    # 5. ARMS — UpperArm (jacket sleeve) + Forearm (rolled cuff + exposed skin + hand)
    # ------------------------------------------------------------
    def build_arm(side_name, side):
        sh = (side * 0.198, -0.008, 1.345)
        el = (side * 0.228, -0.018, 1.070)
        cuff = (side * 0.224, -0.038, 1.015)
        wr = (side * 0.214, -0.088, 0.835)

        upper_parts = [
            # Shoulder deltoid cap blending seamlessly into jacket torso
            create_ellipsoid(f"{side_name}_Shoulder", (0.064, 0.064, 0.068),
                             (side * 0.192, -0.008, 1.345),
                             segs=seg_mid, rings=seg_lo, mat=m_jacket, rgb=w_hi),
            # Upper arm jacket sleeve down to elbow
            create_limb_segment(f"{side_name}_UpperSleeve", sh, el, 0.055, 0.045,
                                segs=seg_mid, mat=m_jacket, rgb=w_hi),
            # Elbow joint
            create_ellipsoid(f"{side_name}_Elbow", (0.044, 0.044, 0.044), el,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_jacket, rgb=w_mid),
        ]
        upper_arm = join_objects(upper_parts, f"{side_name}UpperArm", pivot_world=sh)
        upper_arm.parent = spine
        upper_arm.location = Vector(sh) - Vector((0, 0, 1.00))

        # Forearm: rolled-up jacket sleeve cuff just below elbow + exposed forearm skin + sculpted hand
        forearm_parts = [
            # Thick rolled-up charcoal-navy jacket sleeve cuff (key approved detail!)
            create_taper_cyl(f"{side_name}_RolledCuff", 0.049, 0.046, 0.062, seg_mid,
                             cuff, rot=(math.radians(14), 0, 0), mat=m_jacket, rgb=w_low),
            # Exposed natural forearm skin from rolled cuff to wrist
            create_limb_segment(f"{side_name}_ForearmSkin", cuff, wr, 0.037, 0.027,
                                segs=seg_mid, mat=m_skin, rgb=w_hi),
            # Palm
            create_ellipsoid(f"{side_name}_Palm", (0.022, 0.036, 0.042),
                             (side * 0.210, -0.104, 0.790),
                             rot=(math.radians(14), 0, side * math.radians(-6)),
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_skin, rgb=w_mid),
        ]
        if include_secondary:
            forearm_parts.extend([
                create_limb_segment(f"{side_name}_Thumb",
                                    (side * 0.198, -0.102, 0.798),
                                    (side * 0.184, -0.126, 0.766),
                                    0.010, 0.008, segs=6, mat=m_skin, rgb=w_mid),
                create_limb_segment(f"{side_name}_FingersInner",
                                    (side * 0.204, -0.112, 0.770),
                                    (side * 0.198, -0.126, 0.722),
                                    0.015, 0.010, segs=6, mat=m_skin, rgb=w_low),
                create_limb_segment(f"{side_name}_FingersOuter",
                                    (side * 0.218, -0.108, 0.772),
                                    (side * 0.214, -0.120, 0.728),
                                    0.013, 0.009, segs=6, mat=m_skin, rgb=w_low),
            ])
        else:
            forearm_parts.append(
                create_limb_segment(f"{side_name}_FingersSimple",
                                    (side * 0.210, -0.110, 0.772),
                                    (side * 0.206, -0.122, 0.726),
                                    0.018, 0.012, segs=6, mat=m_skin, rgb=w_low)
            )

        forearm = join_objects(forearm_parts, f"{side_name}Forearm", pivot_world=el)
        forearm.parent = upper_arm
        forearm.location = Vector(el) - Vector(sh)

    build_arm("Left", -1)
    build_arm("Right", 1)

    # ------------------------------------------------------------
    # 6. LEGS — Olive-charcoal reinforced cargo trousers + scuffed black work boots
    #    Grounded strictly at z = 0.000
    # ------------------------------------------------------------
    def build_leg(side_name, side):
        x = side * 0.100
        hip = (x, 0.0, 0.84)
        knee = (x, -0.012, 0.45)
        ankle = (x, 0.006, 0.115)

        thigh_parts = [
            create_limb_segment(f"{side_name}_Thigh", hip, knee, 0.082, 0.062,
                                segs=seg_mid, mat=m_trousers, rgb=w_hi),
            create_ellipsoid(f"{side_name}_Knee", (0.062, 0.062, 0.056), knee,
                             segs=seg_lo, rings=max(4, seg_lo - 2), mat=m_trousers, rgb=w_mid),
        ]
        if include_secondary:
            # Reinforced cargo pockets on outer thighs
            thigh_parts.extend([
                create_box(f"{side_name}_CargoPocket", (0.024, 0.098, 0.132),
                           (x + side * 0.072, -0.006, 0.615),
                           bevel=0.005, mat=m_trousers, rgb=w_low),
                # Reinforced knee patch
                create_box(f"{side_name}_KneePad", (0.082, 0.016, 0.092),
                           (x, -0.066, 0.455),
                           bevel=0.004, mat=m_trousers, rgb=w_low),
            ])
        thigh = join_objects(thigh_parts, f"{side_name}Thigh", pivot_world=hip)
        thigh.parent = pelvis
        thigh.location = Vector(hip) - Vector((0, 0, 0.88))

        shin_parts = [
            create_limb_segment(f"{side_name}_Shin", knee, ankle, 0.058, 0.046,
                                segs=seg_mid, mat=m_trousers, rgb=w_mid),
            # Trouser hem resting over boot shaft
            create_taper_cyl(f"{side_name}_PantCuff", 0.052, 0.050, 0.036, seg_lo,
                             (x, 0.002, 0.140), mat=m_trousers, rgb=w_low),
            # Scuffed black work boot shaft
            create_taper_cyl(f"{side_name}_BootShaft", 0.048, 0.050, 0.115, seg_lo,
                             (x, 0.000, 0.090), mat=m_boots, rgb=w_mid),
            # Thick lugged boot sole (bottom cleanly at z = 0.000)
            create_box(f"{side_name}_BootSole", (0.096, 0.226, 0.038),
                       (x, -0.042, 0.019), bevel=0.006 if include_secondary else 0.0,
                       mat=m_boots, rgb=w_low, smooth=False),
            # Boot toe vamp
            create_ellipsoid(f"{side_name}_BootVamp", (0.047, 0.088, 0.035),
                             (x, -0.068, 0.044), segs=seg_lo, rings=max(4, seg_lo - 2),
                             mat=m_boots, rgb=w_mid),
        ]
        shin = join_objects(shin_parts, f"{side_name}Shin", pivot_world=knee)
        shin.parent = thigh
        shin.location = Vector(knee) - Vector(hip)

    build_leg("Left", -1)
    build_leg("Right", 1)

    export_glb(f"vance_{lod_name}.glb")


if __name__ == "__main__":
    # Ultra: full detail + secondary clothing + articulated facial expression nodes
    build_vance_lod("ultra", seg_hi=18, seg_mid=14, seg_lo=10, include_secondary=True, include_facial_nodes=True)
    # Medium: simplified secondary geometry while retaining recognizable details & facial nodes
    build_vance_lod("medium", seg_hi=12, seg_mid=10, seg_lo=8, include_secondary=True, include_facial_nodes=True)
    # Low: reduced geometry & simplified materials
    build_vance_lod("low", seg_hi=10, seg_mid=8, seg_lo=6, include_secondary=False, include_facial_nodes=False)
    # Potato/Chromebook: lightweight silhouette preserving hair, fringe, glasses, rolled sleeves, badge
    build_vance_lod("potato", seg_hi=8, seg_mid=6, seg_lo=6, include_secondary=False, include_facial_nodes=False)
    print("All 4 Vance (Subject 04) LOD models built successfully.")
