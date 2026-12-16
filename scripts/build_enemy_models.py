import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color=(0.5, 0.5, 0.5, 1.0), metallic=0.05, roughness=0.82,
             emission=(0.0, 0.0, 0.0, 1.0), emission_strength=0.0, use_vcol=True):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if use_vcol:
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = base_color
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_uv_and_vcol(obj, base_rgb, bottom_shade=0.62, top_shade=1.10, noise_amp=0.05, smooth=True):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)

    if smooth:
        for f in bm.faces:
            f.smooth = True

    # Box-projected UVs scaled for world-space micro-textures (~0.6m tile)
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x, co.y
            elif ax >= ay:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.z
            loop[uv_layer].uv = (u * 1.4 + 0.5, v * 1.4 + 0.5)

    zs = [v.co.z for v in bm.verts]
    zmin = min(zs) if zs else 0.0
    zmax = max(zs) if zs else 1.0
    zspan = max(zmax - zmin, 1e-4)

    col_layer = bm.loops.layers.color.new("Col")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            t = (co.z - zmin) / zspan
            shade = bottom_shade + (top_shade - bottom_shade) * t
            # Subtle normal-upward directional AO + deterministic organic grain
            up_boost = 0.06 * loop.vert.normal.z
            h = math.sin(co.x * 23.1 + co.y * 29.7 + co.z * 37.3) * noise_amp
            s = max(0.28, min(1.25, shade + up_boost + h))
            r = max(0.0, min(1.0, base_rgb[0] * s))
            g = max(0.0, min(1.0, base_rgb[1] * s))
            b = max(0.0, min(1.0, base_rgb[2] * s))
            loop[col_layer] = (r, g, b, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_loft(name, rings, mat=None, rgb=(0.5, 0.5, 0.5), segs=12, cap_bottom=True, cap_top=True,
                bottom_shade=0.62, top_shade=1.10, smooth=True):
    """
    Create a smooth organic lofted mesh from a list of rings:
    each ring is (cx, cy, cz, rx, ry, rot_x_rad, pinch_front, pinch_back) or (cx, cy, cz, rx, ry).
    """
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
            # Rotate local y into y/z plane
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

    if cap_bottom and len(ring_verts) > 0:
        b_ring = ring_verts[0]
        c_bot = bm.verts.new((rings[0][0], rings[0][1], rings[0][2]))
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((b_ring[ni], b_ring[i], c_bot))

    if cap_top and len(ring_verts) > 0:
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
                     mat=None, rgb=(0.5, 0.5, 0.5), smooth=True):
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
    add_uv_and_vcol(obj, rgb, smooth=smooth)
    return obj


def create_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.018, mat=None,
               rgb=(0.5, 0.5, 0.5), smooth=False):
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
    add_uv_and_vcol(obj, rgb, smooth=smooth)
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
    """Create a smooth tapered anatomical limb segment connecting p0 to p1."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = max(diff.length, 1e-4)
    mid = (v0 + v1) * 0.5

    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    # 4-ring tapered limb with subtle muscle swell in the middle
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

    # Align local +Z along diff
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
# 1. STANDARD ZOMBIE (Anatomical Cold-War Facility Personnel, ~1.80m)
#    Front faces -Y in Blender (+Z in Three.js)
#    Material slots allow runtime department swapping (Research / Military / Maintenance)
# ============================================================
def build_zombie():
    clear_scene()
    m_skin = make_mat("ZombieSkin", roughness=0.82, metallic=0.02)
    m_upper = make_mat("UpperClothing", roughness=0.90, metallic=0.01)
    m_shirt = make_mat("InnerShirt", roughness=0.88, metallic=0.01)
    m_lower = make_mat("LowerClothing", roughness=0.92, metallic=0.01)
    m_leather = make_mat("LeatherGear", roughness=0.66, metallic=0.06)
    m_stain = make_mat("GrimeStains", roughness=0.72, metallic=0.03)
    m_eye = make_mat("EyeGlow", roughness=0.22, metallic=0.0,
                     emission=(0.95, 0.28, 0.08, 1.0), emission_strength=3.4, use_vcol=False)

    # Neutral grayscale-tinted vertex AO so runtime material tints multiply cleanly
    w_hi = (0.96, 0.96, 0.96)
    w_mid = (0.86, 0.86, 0.86)
    w_low = (0.76, 0.76, 0.76)

    root = bpy.data.objects.new("ZombieRoot", None)
    bpy.context.collection.objects.link(root)

    # TORSO (pivot at pelvis z=0.88) — refined humanoid proportions & layered Cold-War uniform folds
    torso_parts = [
        # Anatomical sculpted torso (natural hip -> tapered waist -> ribcage -> broad shoulders -> trapezius)
        create_loft("TorsoCore", [
            (0.0, 0.004, 0.82, 0.160, 0.112),
            (0.0, 0.002, 0.91, 0.168, 0.116),
            (0.0, -0.004, 1.03, 0.152, 0.108),
            (0.0, -0.014, 1.16, 0.192, 0.128),
            (0.0, -0.016, 1.30, 0.218, 0.130),
            (0.0, -0.012, 1.38, 0.198, 0.114),
            (0.0, -0.008, 1.44, 0.118, 0.092),
        ], mat=m_upper, rgb=w_hi, segs=16),
        # Subtle garment hem/jacket fold ridge above waist belt
        create_loft("JacketHemFold", [
            (0.0, -0.002, 0.97, 0.168, 0.118),
            (0.0, -0.004, 1.01, 0.162, 0.114),
        ], mat=m_upper, rgb=w_mid, segs=14),
        # Subtle inner shirt V-opening nestled flush against upper chest
        create_ellipsoid("InnerShirtV", (0.068, 0.028, 0.105), (0.0, -0.118, 1.30),
                         rot=(math.radians(8), 0, 0), segs=10, rings=8, mat=m_shirt, rgb=w_hi),
        # Softly contoured jacket/coat lapels (left & right)
        create_limb_segment("LapelL", (-0.064, -0.118, 1.39), (-0.036, -0.128, 1.18), 0.026, 0.018, segs=8, mat=m_upper, rgb=w_mid),
        create_limb_segment("LapelR", (0.064, -0.118, 1.39), (0.036, -0.128, 1.18), 0.026, 0.018, segs=8, mat=m_upper, rgb=w_mid),
        # Collar wrapping neck base smoothly
        create_loft("Collar", [
            (0.0, -0.008, 1.39, 0.106, 0.098),
            (0.0, -0.006, 1.46, 0.092, 0.088),
        ], mat=m_upper, rgb=w_mid, segs=14, cap_top=False),
        # Waist belt + metallic buckle
        create_loft("Belt", [
            (0.0, 0.0, 0.935, 0.172, 0.120),
            (0.0, 0.0, 0.985, 0.170, 0.119),
        ], mat=m_leather, rgb=w_mid, segs=14),
        create_box("BeltBuckle", (0.056, 0.022, 0.044), (0.0, -0.124, 0.960),
                   bevel=0.005, mat=m_leather, rgb=w_hi),
        # Pelvis / hips trouser base
        create_loft("PelvisPants", [
            (0.0, 0.0, 0.77, 0.156, 0.110),
            (0.0, 0.0, 0.93, 0.166, 0.116),
        ], mat=m_lower, rgb=w_hi, segs=14),
        # Subtle worn chest/abdomen fabric crease & grime patch
        create_ellipsoid("ChestStain", (0.075, 0.018, 0.095), (0.04, -0.126, 1.13),
                         mat=m_stain, rgb=w_low),
    ]
    torso = join_objects(torso_parts, "Torso", pivot_world=(0, 0, 0.88))
    torso.parent = root

    # HEAD (pivot at neck base z=1.44) — seated naturally into collar with organic facial contours
    head_parts = [
        # Shorter, sturdier anatomical neck seated cleanly into collar
        create_loft("Neck", [
            (0.0, -0.006, 1.40, 0.072, 0.068),
            (0.0, -0.012, 1.47, 0.062, 0.062),
            (0.0, -0.018, 1.53, 0.062, 0.062),
        ], mat=m_skin, rgb=w_mid, segs=12),
        # Organic cranium seated naturally on neck
        create_ellipsoid("Cranium", (0.094, 0.112, 0.114), (0.0, -0.020, 1.625),
                         segs=14, rings=10, mat=m_skin, rgb=w_hi),
        # Sculpted face / cheekbones
        create_ellipsoid("Cheeks", (0.084, 0.076, 0.058), (0.0, -0.064, 1.578),
                         segs=12, rings=8, mat=m_skin, rgb=w_hi),
        # Smooth organic brow ridge (not boxy)
        create_ellipsoid("BrowRidge", (0.074, 0.026, 0.018), (0.0, -0.112, 1.640),
                         segs=10, rings=6, mat=m_skin, rgb=w_mid),
        # Nose bridge & tip
        create_taper_cyl("Nose", 0.015, 0.008, 0.044, 6, (0.0, -0.132, 1.596),
                         rot=(math.radians(-18), 0, 0), mat=m_skin, rgb=w_hi),
        # Sculpted lower jaw & chin
        create_ellipsoid("Jaw", (0.062, 0.070, 0.052), (0.0, -0.058, 1.530),
                         segs=10, rings=8, mat=m_skin, rgb=w_mid),
        # Recessed mouth cavity
        create_ellipsoid("MouthCavity", (0.032, 0.014, 0.011), (0.0, -0.118, 1.542),
                         segs=8, rings=6, mat=m_stain, rgb=(0.45, 0.35, 0.35)),
        # Tucked organic ears
        create_ellipsoid("EarL", (0.013, 0.020, 0.030), (-0.088, -0.022, 1.608),
                         segs=8, rings=6, mat=m_skin, rgb=w_mid),
        create_ellipsoid("EarR", (0.013, 0.020, 0.030), (0.088, -0.022, 1.608),
                         segs=8, rings=6, mat=m_skin, rgb=w_mid),
        # Sunken eye sockets + restrained glowing eyes
        create_ellipsoid("SocketL", (0.021, 0.014, 0.016), (-0.035, -0.118, 1.620),
                         segs=8, rings=6, mat=m_stain, rgb=(0.40, 0.40, 0.40)),
        create_ellipsoid("SocketR", (0.021, 0.014, 0.016), (0.035, -0.118, 1.620),
                         segs=8, rings=6, mat=m_stain, rgb=(0.40, 0.40, 0.40)),
        create_ellipsoid("EyeL", (0.012, 0.009, 0.009), (-0.035, -0.128, 1.620),
                         segs=8, rings=6, mat=m_eye, rgb=(1.0, 0.3, 0.1)),
        create_ellipsoid("EyeR", (0.012, 0.009, 0.009), (0.035, -0.128, 1.620),
                         segs=8, rings=6, mat=m_eye, rgb=(1.0, 0.3, 0.1)),
    ]
    head = join_objects(head_parts, "Head", pivot_world=(0, 0, 1.44))
    head.parent = torso
    head.location = Vector((0, 0, 1.44)) - torso.location

    # ARMS (seated seamlessly into torso shoulders — zero ball-joint gap!)
    def build_arm(name, side):
        sx = side * 0.200
        sh = (sx, -0.012, 1.335)
        el = (side * 0.236, -0.072, 1.065)
        cuff = (side * 0.232, -0.202, 0.875)
        wr = (side * 0.230, -0.228, 0.840)
        parts = [
            # Tapered deltoid sleeve cap overlapping smoothly into torso shoulder
            create_ellipsoid(f"{name}_Shoulder", (0.068, 0.068, 0.072), (side * 0.194, -0.012, 1.335),
                             segs=12, rings=8, mat=m_upper, rgb=w_hi),
            # Upper arm sleeve
            create_limb_segment(f"{name}_Upper", sh, el, 0.056, 0.045, segs=10, mat=m_upper, rgb=w_hi),
            # Elbow joint with subtle sleeve fold
            create_ellipsoid(f"{name}_Elbow", (0.045, 0.045, 0.046), el,
                             segs=8, rings=6, mat=m_upper, rgb=w_mid),
            # Forearm sleeve down to turned cuff
            create_limb_segment(f"{name}_Forearm", el, cuff, 0.044, 0.036, segs=10, mat=m_upper, rgb=w_mid),
            # Rolled/hemmed sleeve cuff ring
            create_taper_cyl(f"{name}_SleeveCuff", 0.039, 0.037, 0.032, 10, cuff,
                             rot=(math.radians(34), 0, 0), mat=m_upper, rgb=w_low),
            # Exposed wrist
            create_limb_segment(f"{name}_Wrist", cuff, wr, 0.028, 0.025, segs=8, mat=m_skin, rgb=w_mid),
            # Sculpted palm
            create_ellipsoid(f"{name}_Palm", (0.024, 0.038, 0.044),
                             (side * 0.226, -0.258, 0.800),
                             rot=(math.radians(32), 0, side * math.radians(-8)),
                             segs=8, rings=6, mat=m_skin, rgb=w_mid),
            # Articulated thumb
            create_limb_segment(f"{name}_Thumb",
                                (side * 0.212, -0.254, 0.808),
                                (side * 0.198, -0.292, 0.778),
                                0.011, 0.008, segs=6, mat=m_skin, rgb=w_mid),
            # Curled finger cluster (two contoured digits groups for organic silhouette)
            create_limb_segment(f"{name}_FingersInner",
                                (side * 0.220, -0.274, 0.782),
                                (side * 0.214, -0.308, 0.738),
                                0.016, 0.011, segs=6, mat=m_skin, rgb=w_low),
            create_limb_segment(f"{name}_FingersOuter",
                                (side * 0.234, -0.270, 0.784),
                                (side * 0.228, -0.300, 0.744),
                                0.014, 0.010, segs=6, mat=m_skin, rgb=w_low),
        ]
        arm = join_objects(parts, name, pivot_world=sh)
        arm.parent = torso
        arm.location = Vector(sh) - torso.location
        return arm

    build_arm("LeftArm", -1)
    build_arm("RightArm", 1)

    # LEGS (anatomical thighs, knee trouser fold, calves, lace-up work boots grounded cleanly at z = 0.000)
    def build_leg(name, side):
        x = side * 0.102
        hip = (x, 0.0, 0.84)
        knee = (x, -0.014, 0.45)
        ankle = (x, 0.008, 0.105)
        parts = [
            create_limb_segment(f"{name}_Thigh", hip, knee, 0.082, 0.060, segs=12, mat=m_lower, rgb=w_hi),
            create_ellipsoid(f"{name}_Knee", (0.060, 0.062, 0.055), knee,
                             segs=8, rings=6, mat=m_lower, rgb=w_mid),
            create_limb_segment(f"{name}_Shin", knee, ankle, 0.058, 0.044, segs=12, mat=m_lower, rgb=w_mid),
            # Trouser hem cuff meeting boot top
            create_taper_cyl(f"{name}_PantCuff", 0.052, 0.050, 0.036, 10, (x, 0.004, 0.135),
                             mat=m_lower, rgb=w_low),
            # Lace-up ankle boot shaft
            create_taper_cyl(f"{name}_BootShaft", 0.048, 0.050, 0.11, 10, (x, 0.002, 0.088),
                             mat=m_leather, rgb=w_mid),
            # Boot heel & sole (bottom cleanly at z = 0.000)
            create_box(f"{name}_BootSole", (0.094, 0.220, 0.036), (x, -0.040, 0.018),
                       bevel=0.008, mat=m_leather, rgb=w_low, smooth=False),
            create_ellipsoid(f"{name}_BootVamp", (0.046, 0.086, 0.034), (x, -0.065, 0.042),
                             segs=10, rings=6, mat=m_leather, rgb=w_mid),
        ]
        leg = join_objects(parts, name, pivot_world=hip)
        leg.parent = root
        return leg

    build_leg("LeftLeg", -1)
    build_leg("RightLeg", 1)

    export_glb("zombie.glb")


# ============================================================
# 2. AGILE TEST SUBJECT (Lean, hunched clinical specimen, ~1.68m)
#    Pivots match existing hitboxes: Torso y=0.90, Head Torso-local (0, 0.58, 0.10)
# ============================================================
def build_agile_subject():
    clear_scene()
    m_skin = make_mat("AgileSkin", roughness=0.78, metallic=0.02)
    m_scrubs = make_mat("AgileScrubs", roughness=0.90, metallic=0.01)
    m_harness = make_mat("AgileHarness", roughness=0.62, metallic=0.18)
    m_stain = make_mat("AgileStain", roughness=0.74, metallic=0.02)
    m_glow = make_mat("AgileTelemetry", roughness=0.22, metallic=0.1,
                      emission=(0.14, 0.78, 0.72, 1.0), emission_strength=2.2, use_vcol=False)
    m_eye = make_mat("AgileEye", roughness=0.18, metallic=0.0,
                     emission=(0.72, 0.92, 0.24, 1.0), emission_strength=3.6, use_vcol=False)

    w_hi = (0.96, 0.96, 0.96)
    w_mid = (0.85, 0.85, 0.85)
    w_low = (0.74, 0.74, 0.74)

    root = bpy.data.objects.new("AgileRoot", None)
    bpy.context.collection.objects.link(root)

    # TORSO (pivot at (0, 0, 0.90))
    torso_parts = [
        # Lean, narrow ribcage & gaunt waist in torn clinical scrubs
        create_loft("AgileTorso", [
            (0.0, 0.00, 0.80, 0.148, 0.100),
            (0.0, 0.00, 0.94, 0.132, 0.092),
            (0.0, -0.018, 1.10, 0.158, 0.106),
            (0.0, -0.032, 1.24, 0.178, 0.114),
            (0.0, -0.042, 1.36, 0.172, 0.102),
            (0.0, -0.050, 1.44, 0.105, 0.078),
        ], mat=m_scrubs, rgb=w_hi, segs=12),
        # Chest restraint harness & shoulder straps
        create_loft("ChestStrap", [
            (0.0, -0.022, 1.18, 0.180, 0.118),
            (0.0, -0.028, 1.24, 0.182, 0.118),
        ], mat=m_harness, rgb=w_mid, segs=12),
        create_box("StrapL", (0.042, 0.21, 0.025), (-0.095, -0.032, 1.38),
                   rot=(math.radians(16), 0, 0), bevel=0.005, mat=m_harness, rgb=w_mid),
        create_box("StrapR", (0.042, 0.21, 0.025), (0.095, -0.032, 1.38),
                   rot=(math.radians(16), 0, 0), bevel=0.005, mat=m_harness, rgb=w_mid),
        # Chest biometric transponder badge (restrained cyan indicator strip)
        create_box("ChestSensorBox", (0.095, 0.032, 0.055), (0.0, -0.145, 1.21),
                   bevel=0.006, mat=m_harness, rgb=w_low),
        create_box("ChestSensorLED", (0.068, 0.012, 0.016), (0.0, -0.160, 1.215),
                   bevel=0.003, mat=m_glow, rgb=(0.2, 0.9, 0.85)),
        # Dorsal spine telemetry rig (3 compact clinical electrode pods — grounded, not fantasy spikes)
        create_box("SpinePod1", (0.052, 0.042, 0.072), (0.0, 0.095, 1.06),
                   rot=(math.radians(-12), 0, 0), bevel=0.008, mat=m_harness, rgb=w_mid),
        create_box("SpinePod2", (0.056, 0.044, 0.072), (0.0, 0.088, 1.20),
                   rot=(math.radians(-18), 0, 0), bevel=0.008, mat=m_harness, rgb=w_mid),
        create_box("SpinePod3", (0.050, 0.040, 0.068), (0.0, 0.070, 1.33),
                   rot=(math.radians(-22), 0, 0), bevel=0.008, mat=m_harness, rgb=w_mid),
        create_box("SpineLED1", (0.026, 0.014, 0.034), (0.0, 0.116, 1.06),
                   bevel=0.003, mat=m_glow, rgb=(0.2, 0.9, 0.85)),
        create_box("SpineLED2", (0.026, 0.014, 0.034), (0.0, 0.110, 1.20),
                   bevel=0.003, mat=m_glow, rgb=(0.2, 0.9, 0.85)),
        create_box("SpineLED3", (0.024, 0.014, 0.030), (0.0, 0.090, 1.33),
                   bevel=0.003, mat=m_glow, rgb=(0.2, 0.9, 0.85)),
        # Torn hem / exposure stain
        create_ellipsoid("ScrubStain", (0.09, 0.025, 0.12), (-0.04, -0.105, 1.04),
                         mat=m_stain, rgb=w_low),
    ]
    torso = join_objects(torso_parts, "Torso", pivot_world=(0, 0, 0.90))
    torso.parent = root

    # HEAD (pivot at (0, -0.10, 1.48) -> Torso-local (0, -0.10, 0.58) -> Three.js (0, 0.58, 0.10))
    head_parts = [
        # Biometric restraint collar around neck
        create_taper_cyl("CollarRing", 0.082, 0.074, 0.058, 12, (0.0, -0.095, 1.485),
                         rot=(math.radians(16), 0, 0), mat=m_harness, rgb=w_mid),
        create_box("CollarLED", (0.032, 0.016, 0.014), (0.0, -0.172, 1.485),
                   bevel=0.003, mat=m_glow, rgb=(0.2, 0.9, 0.85)),
        # Lean forward-craned neck
        create_limb_segment("AgileNeck", (0.0, -0.085, 1.45), (0.0, -0.125, 1.56), 0.050, 0.046,
                            segs=10, mat=m_skin, rgb=w_mid),
        # Gaunt oval cranium
        create_ellipsoid("AgileSkull", (0.086, 0.112, 0.106), (0.0, -0.132, 1.635),
                         segs=14, rings=10, mat=m_skin, rgb=w_hi),
        # Sunken cheekbones & gaunt jaw
        create_ellipsoid("AgileJaw", (0.056, 0.072, 0.052), (0.0, -0.165, 1.552),
                         segs=10, rings=8, mat=m_skin, rgb=w_mid),
        create_box("AgileBrow", (0.128, 0.042, 0.026), (0.0, -0.220, 1.652),
                   bevel=0.008, mat=m_skin, rgb=w_mid, smooth=True),
        # Eyes
        create_ellipsoid("AgileSocketL", (0.022, 0.015, 0.017), (-0.034, -0.222, 1.628),
                         segs=8, rings=6, mat=m_stain, rgb=(0.35, 0.35, 0.35)),
        create_ellipsoid("AgileSocketR", (0.022, 0.015, 0.017), (0.034, -0.222, 1.628),
                         segs=8, rings=6, mat=m_stain, rgb=(0.35, 0.35, 0.35)),
        create_ellipsoid("AgileEyeL", (0.014, 0.010, 0.011), (-0.034, -0.232, 1.628),
                         segs=8, rings=6, mat=m_eye, rgb=(0.8, 1.0, 0.3)),
        create_ellipsoid("AgileEyeR", (0.014, 0.010, 0.011), (0.034, -0.232, 1.628),
                         segs=8, rings=6, mat=m_eye, rgb=(0.8, 1.0, 0.3)),
    ]
    head = join_objects(head_parts, "Head", pivot_world=(0, -0.10, 1.48))
    head.parent = torso
    head.location = Vector((0, -0.10, 1.48)) - torso.location

    # ARMS (long sinewy arms tucked cleanly into shoulder sockets with wrist restraint cuffs & gaunt fingers)
    def build_agile_arm(name, side):
        sh = (side * 0.172, -0.042, 1.35)
        el = (side * 0.210, -0.095, 1.03)
        wr = (side * 0.198, -0.240, 0.74)
        parts = [
            create_ellipsoid(f"{name}_Sh", (0.062, 0.060, 0.062), sh,
                             segs=10, rings=6, mat=m_scrubs, rgb=w_hi),
            create_limb_segment(f"{name}_Upper", sh, el, 0.046, 0.037, segs=8, mat=m_skin, rgb=w_hi),
            create_limb_segment(f"{name}_Fore", el, wr, 0.037, 0.028, segs=8, mat=m_skin, rgb=w_mid),
            # Metal/leather wrist restraint cuff + telemetry dot
            create_taper_cyl(f"{name}_Cuff", 0.036, 0.034, 0.065, 10,
                             (side * 0.200, -0.218, 0.782),
                             rot=(math.radians(26), 0, 0), mat=m_harness, rgb=w_mid),
            create_box(f"{name}_CuffLED", (0.014, 0.014, 0.026),
                       (side * 0.226, -0.218, 0.782), bevel=0.003, mat=m_glow, rgb=(0.2, 0.9, 0.85)),
            # Gaunt splayed hand & long hooked fingers
            create_ellipsoid(f"{name}_Hand", (0.024, 0.040, 0.048),
                             (side * 0.194, -0.270, 0.695),
                             rot=(math.radians(32), 0, 0), segs=8, rings=6, mat=m_skin, rgb=w_mid),
            create_limb_segment(f"{name}_Claw1", (side * 0.184, -0.285, 0.675), (side * 0.180, -0.335, 0.610),
                                0.011, 0.004, segs=6, mat=m_skin, rgb=w_low),
            create_limb_segment(f"{name}_Claw2", (side * 0.198, -0.288, 0.672), (side * 0.196, -0.342, 0.602),
                                0.011, 0.004, segs=6, mat=m_skin, rgb=w_low),
            create_limb_segment(f"{name}_Claw3", (side * 0.212, -0.282, 0.675), (side * 0.212, -0.330, 0.612),
                                0.010, 0.004, segs=6, mat=m_skin, rgb=w_low),
        ]
        arm = join_objects(parts, name, pivot_world=sh)
        arm.parent = torso
        arm.location = Vector(sh) - torso.location
        return arm

    build_agile_arm("LeftArm", -1)
    build_agile_arm("RightArm", 1)

    # LEGS (lean athletic legs, grounded at z = 0.000)
    def build_agile_leg(name, side):
        x = side * 0.102
        hip = (x, 0.0, 0.86)
        knee = (x, -0.045, 0.45)
        ankle = (x, 0.015, 0.075)
        parts = [
            create_ellipsoid(f"{name}_Hip", (0.068, 0.068, 0.068), hip,
                             segs=8, rings=6, mat=m_scrubs, rgb=w_hi),
            create_limb_segment(f"{name}_Thigh", hip, knee, 0.068, 0.048, segs=10, mat=m_scrubs, rgb=w_hi),
            create_ellipsoid(f"{name}_Knee", (0.048, 0.050, 0.048), knee,
                             segs=8, rings=6, mat=m_scrubs, rgb=w_mid),
            create_limb_segment(f"{name}_Shin", knee, ankle, 0.046, 0.032, segs=10, mat=m_skin, rgb=w_mid),
            # Wrapped ankle / thin clinical slipper grounded at z = 0
            create_box(f"{name}_Foot", (0.078, 0.195, 0.046), (x, -0.042, 0.023),
                       bevel=0.012, mat=m_harness, rgb=w_low, smooth=True),
        ]
        leg = join_objects(parts, name, pivot_world=hip)
        leg.parent = root
        return leg

    build_agile_leg("LeftLeg", -1)
    build_agile_leg("RightLeg", 1)

    export_glb("agile_subject.glb")


# ============================================================
# 3. ARMORED CONTAINMENT UNIT (~2.12m Cold-War Heavy Security/Containment)
#    Preserves exact 10 breakable ArmorPlate_0..9 nodes and ChestCoreWeakPoint!
#    Pivots: Torso (0, 0, 1.24), Head Torso-local (0, -0.06, 0.72),
#            LeftArm/RightArm Torso-local (±0.43, 0, 0.48), LeftLeg/RightLeg (±0.22, 0, 1.04)
# ============================================================
def build_armored_unit():
    clear_scene()
    m_under = make_mat("ArmoredUnderSuit", roughness=0.80, metallic=0.14)
    m_plate = make_mat("ArmoredPlateSteel", roughness=0.44, metallic=0.74)
    m_trim = make_mat("ArmoredPlateHazard", roughness=0.52, metallic=0.38)
    m_gear = make_mat("ArmoredPolymerGear", roughness=0.60, metallic=0.22)
    m_visor = make_mat("ArmoredVisor", roughness=0.18, metallic=0.1,
                       emission=(1.0, 0.30, 0.06, 1.0), emission_strength=3.2, use_vcol=False)
    m_core = make_mat("WeakPointCore", roughness=0.16, metallic=0.15,
                      emission=(0.12, 0.82, 1.0, 1.0), emission_strength=2.6, use_vcol=False)

    w_hi = (0.96, 0.96, 0.96)
    w_mid = (0.85, 0.85, 0.85)
    w_low = (0.72, 0.72, 0.72)

    root = bpy.data.objects.new("ArmoredRoot", None)
    bpy.context.collection.objects.link(root)

    # TORSO UNDER-CHASSIS (pivot at (0, 0, 1.24))
    torso_parts = [
        # Heavy insulated containment under-suit torso
        create_loft("InnerTorso", [
            (0.0, 0.0, 1.06, 0.28, 0.20),
            (0.0, 0.0, 1.22, 0.30, 0.21),
            (0.0, -0.01, 1.44, 0.35, 0.24),
            (0.0, -0.01, 1.68, 0.39, 0.25),
            (0.0, 0.0, 1.84, 0.34, 0.22),
            (0.0, 0.0, 1.94, 0.22, 0.18),
        ], mat=m_under, rgb=w_hi, segs=14),
        # Armored collar/gorget ring
        create_taper_cyl("Gorget", 0.25, 0.21, 0.13, 14, (0.0, -0.02, 1.92),
                         mat=m_gear, rgb=w_mid),
        # Chest containment core bezel housing (at Torso-local y=0.30, z=+0.26 -> Blender y=-0.26, z=1.54)
        create_taper_cyl("CoreHousing", 0.175, 0.155, 0.10, 14, (0.0, -0.25, 1.54),
                         rot=(math.radians(90), 0, 0), mat=m_gear, rgb=w_low),
        # Glowing vulnerable Chest Containment Core
        create_ellipsoid("ChestCoreWeakPoint", (0.132, 0.095, 0.132), (0.0, -0.295, 1.54),
                         segs=12, rings=10, mat=m_core, rgb=(0.2, 0.9, 1.0)),
        # Dorsal pressurized dual-canister containment pack + manifold
        create_box("BackPackFrame", (0.48, 0.18, 0.56), (0.0, 0.29, 1.54),
                   bevel=0.025, mat=m_gear, rgb=w_low),
        create_taper_cyl("BackTankL", 0.11, 0.11, 0.56, 12, (-0.13, 0.36, 1.55),
                         mat=m_plate, rgb=w_mid),
        create_taper_cyl("BackTankR", 0.11, 0.11, 0.56, 12, (0.13, 0.36, 1.55),
                         mat=m_plate, rgb=w_mid),
        create_box("BackCoreStrip", (0.12, 0.05, 0.34), (0.0, 0.39, 1.54),
                   bevel=0.010, mat=m_core, rgb=(0.2, 0.9, 1.0)),
        # Heavy tactical waist belt + pouches
        create_loft("HeavyBelt", [
            (0.0, 0.0, 1.12, 0.315, 0.225),
            (0.0, 0.0, 1.21, 0.315, 0.225),
        ], mat=m_gear, rgb=w_mid, segs=14),
        create_box("PouchL", (0.11, 0.09, 0.15), (-0.31, -0.06, 1.16), bevel=0.015, mat=m_gear, rgb=w_low),
        create_box("PouchR", (0.11, 0.09, 0.15), (0.31, -0.06, 1.16), bevel=0.015, mat=m_gear, rgb=w_low),
    ]
    torso = join_objects(torso_parts, "Torso", pivot_world=(0, 0, 1.24))
    torso.parent = root

    # Helper to attach breakable armor plate mesh cleanly to a parent using parent's world pivot
    def attach_plate(parts, plate_name, pivot_world, parent_obj, parent_world_pivot):
        plate = join_objects(parts, plate_name, pivot_world=pivot_world)
        plate.parent = parent_obj
        plate.location = Vector(pivot_world) - Vector(parent_world_pivot)
        return plate

    torso_pivot = (0, 0, 1.24)

    # ArmorPlate_0: Left contoured ballistic chest plate (angled to frame the glowing core)
    attach_plate([
        create_box("CP0_Main", (0.28, 0.10, 0.52), (-0.25, -0.26, 1.54),
                   rot=(math.radians(6), math.radians(5), math.radians(16)), bevel=0.022, mat=m_trim, rgb=w_hi),
        create_box("CP0_Rib", (0.24, 0.05, 0.10), (-0.25, -0.30, 1.66),
                   rot=(math.radians(6), math.radians(5), math.radians(16)), bevel=0.012, mat=m_plate, rgb=w_mid),
    ], "ArmorPlate_0", (-0.25, -0.26, 1.54), torso, torso_pivot)

    # ArmorPlate_1: Right contoured ballistic chest plate (slightly battle-canted)
    attach_plate([
        create_box("CP1_Main", (0.28, 0.10, 0.50), (0.25, -0.26, 1.52),
                   rot=(math.radians(6), math.radians(-7), math.radians(-16)), bevel=0.022, mat=m_plate, rgb=w_hi),
        create_box("CP1_Rib", (0.24, 0.05, 0.10), (0.25, -0.30, 1.64),
                   rot=(math.radians(6), math.radians(-7), math.radians(-16)), bevel=0.012, mat=m_trim, rgb=w_mid),
    ], "ArmorPlate_1", (0.25, -0.26, 1.52), torso, torso_pivot)

    # ArmorPlate_2: Abdominal / pelvic ballistic apron plate
    attach_plate([
        create_box("AP2_Front", (0.44, 0.09, 0.24), (0.0, -0.24, 1.15),
                   rot=(math.radians(-8), 0, 0), bevel=0.022, mat=m_plate, rgb=w_hi),
        create_box("AP2_Guard", (0.30, 0.08, 0.18), (0.0, -0.23, 0.99),
                   rot=(math.radians(10), 0, 0), bevel=0.020, mat=m_trim, rgb=w_mid),
    ], "ArmorPlate_2", (0.0, -0.24, 1.12), torso, torso_pivot)

    # ArmorPlate_3 & 4: Contoured layered shoulder pauldrons
    attach_plate([
        create_ellipsoid("P3_Dome", (0.17, 0.21, 0.15), (-0.44, 0.0, 1.78),
                         rot=(0, math.radians(-18), 0), segs=12, rings=8, mat=m_plate, rgb=w_hi),
        create_box("P3_Skirt", (0.12, 0.30, 0.18), (-0.53, 0.0, 1.66),
                   rot=(0, math.radians(-14), 0), bevel=0.022, mat=m_plate, rgb=w_mid),
    ], "ArmorPlate_3", (-0.45, 0.0, 1.76), torso, torso_pivot)

    attach_plate([
        create_ellipsoid("P4_Dome", (0.17, 0.21, 0.15), (0.44, 0.0, 1.78),
                         rot=(0, math.radians(20), 0), segs=12, rings=8, mat=m_trim, rgb=w_hi),
        create_box("P4_Skirt", (0.12, 0.30, 0.18), (0.53, 0.0, 1.66),
                   rot=(0, math.radians(14), 0), bevel=0.022, mat=m_plate, rgb=w_mid),
    ], "ArmorPlate_4", (0.45, 0.0, 1.76), torso, torso_pivot)

    # HEAD (pivot at (0, -0.06, 1.96) -> Torso-local (0, -0.06, 0.72) -> Three.js (0, 0.72, 0.06))
    head_pivot = (0, -0.06, 1.96)
    head_parts = [
        # Sealed hazmat/containment under-helmet hood
        create_ellipsoid("HeadHood", (0.155, 0.175, 0.185), (0.0, -0.06, 2.14),
                         segs=14, rings=10, mat=m_under, rgb=w_hi),
        # Cracked amber tactical faceplate visor
        create_box("VisorGlow", (0.23, 0.08, 0.085), (0.0, -0.215, 2.155),
                   rot=(math.radians(6), 0, 0), bevel=0.018, mat=m_visor, rgb=(1.0, 0.4, 0.1), smooth=True),
        # Respirator nose/chin mask + dual side filter canisters
        create_box("RespiratorMask", (0.16, 0.12, 0.11), (0.0, -0.20, 2.04),
                   bevel=0.020, mat=m_gear, rgb=w_low),
        create_taper_cyl("FilterL", 0.048, 0.044, 0.085, 10, (-0.125, -0.17, 2.04),
                         rot=(math.radians(78), 0, math.radians(35)), mat=m_gear, rgb=w_mid),
        create_taper_cyl("FilterR", 0.048, 0.044, 0.085, 10, (0.125, -0.17, 2.04),
                         rot=(math.radians(78), 0, math.radians(-35)), mat=m_gear, rgb=w_mid),
    ]
    head = join_objects(head_parts, "Head", pivot_world=head_pivot)
    head.parent = torso
    head.location = Vector(head_pivot) - Vector(torso_pivot)

    # ArmorPlate_5: Heavy contoured containment helmet dome + brow visor shield + comms stub
    attach_plate([
        create_ellipsoid("HelmDome", (0.205, 0.225, 0.155), (0.0, -0.055, 2.24),
                         segs=14, rings=8, mat=m_plate, rgb=w_hi),
        create_box("HelmBrow", (0.31, 0.14, 0.055), (0.0, -0.195, 2.225),
                   rot=(math.radians(12), 0, 0), bevel=0.014, mat=m_trim, rgb=w_hi),
        create_taper_cyl("HelmAntenna", 0.010, 0.005, 0.22, 6, (0.19, 0.01, 2.34),
                         mat=m_gear, rgb=w_low),
    ], "ArmorPlate_5", (0.0, -0.06, 2.22), head, head_pivot)

    # ARMS (heavy insulated arms seamlessly seated into torso + breakable vambraces ArmorPlate_6 & 7)
    def build_armored_arm(name, side, plate_idx):
        sh = (side * 0.43, 0.0, 1.72)
        el = (side * 0.48, -0.04, 1.34)
        wr = (side * 0.47, -0.14, 1.00)
        parts = [
            create_ellipsoid(f"{name}_Deltoid", (0.135, 0.135, 0.135), sh,
                             segs=10, rings=8, mat=m_under, rgb=w_hi),
            create_limb_segment(f"{name}_Upper", sh, el, 0.118, 0.102, segs=10, mat=m_under, rgb=w_hi),
            create_ellipsoid(f"{name}_ElbowPad", (0.105, 0.105, 0.095), el,
                             segs=10, rings=6, mat=m_gear, rgb=w_mid),
            create_limb_segment(f"{name}_Fore", el, wr, 0.102, 0.088, segs=10, mat=m_under, rgb=w_mid),
            # Heavy gauntlet fist
            create_box(f"{name}_Gauntlet", (0.16, 0.18, 0.16), (side * 0.465, -0.16, 0.91),
                       bevel=0.028, mat=m_gear, rgb=w_low),
            create_box(f"{name}_KnuckleBar", (0.165, 0.05, 0.045), (side * 0.465, -0.24, 0.90),
                       bevel=0.010, mat=m_visor, rgb=(1.0, 0.4, 0.1)),
        ]
        arm = join_objects(parts, name, pivot_world=sh)
        arm.parent = torso
        arm.location = Vector(sh) - Vector(torso_pivot)

        # Contoured forearm vambrace plate
        attach_plate([
            create_taper_cyl(f"Vam_{plate_idx}", 0.128, 0.118, 0.34, 10,
                             (side * 0.475, -0.095, 1.16),
                             rot=(math.radians(15), 0, 0), mat=m_plate, rgb=w_hi),
        ], f"ArmorPlate_{plate_idx}", (side * 0.475, -0.095, 1.16), arm, sh)
        return arm

    build_armored_arm("LeftArm", -1, 6)
    build_armored_arm("RightArm", 1, 7)

    # LEGS (heavy containment legs + breakable shin greaves ArmorPlate_8 & 9, grounded at z = 0.000)
    def build_armored_leg(name, side, plate_idx):
        x = side * 0.22
        hip = (x, 0.0, 1.04)
        knee = (x, -0.02, 0.56)
        ankle = (x, 0.01, 0.12)
        parts = [
            create_limb_segment(f"{name}_Thigh", hip, knee, 0.145, 0.122, segs=10, mat=m_under, rgb=w_hi),
            create_ellipsoid(f"{name}_Knee", (0.118, 0.125, 0.105), knee,
                             segs=10, rings=6, mat=m_gear, rgb=w_mid),
            create_limb_segment(f"{name}_Shin", knee, ankle, 0.120, 0.102, segs=10, mat=m_under, rgb=w_mid),
            # Heavy reinforced boot grounded cleanly at z = 0.000
            create_box(f"{name}_Boot", (0.21, 0.34, 0.12), (x, -0.055, 0.06),
                       bevel=0.024, mat=m_gear, rgb=w_low),
        ]
        leg = join_objects(parts, name, pivot_world=hip)
        leg.parent = root

        # Contoured shin greave + knee armor guard
        attach_plate([
            create_box(f"Greave_{plate_idx}", (0.21, 0.12, 0.38), (x, -0.095, 0.34),
                       bevel=0.028, mat=m_trim, rgb=w_hi),
            create_ellipsoid(f"KneeGuard_{plate_idx}", (0.11, 0.08, 0.10), (x, -0.12, 0.55),
                             segs=10, rings=6, mat=m_plate, rgb=w_hi),
        ], f"ArmorPlate_{plate_idx}", (x, -0.095, 0.38), leg, hip)
        return leg

    build_armored_leg("LeftLeg", -1, 8)
    build_armored_leg("RightLeg", 1, 9)

    export_glb("armored_unit.glb")


# ============================================================
# 4. EMBER HOUND (Natural Lean 4-Legged Canine, ~0.74m shoulder height)
#    Front faces -Y in Blender (+Z in Three.js)
# ============================================================
def build_ember_hound():
    clear_scene()
    m_hide = make_mat("HoundCharred", roughness=0.90, metallic=0.03)
    m_muscle = make_mat("HoundMuscle", roughness=0.78, metallic=0.04)
    m_ember = make_mat("EmberCore", roughness=0.28, metallic=0.04,
                       emission=(1.0, 0.34, 0.04, 1.0), emission_strength=3.0, use_vcol=False)
    m_eye = make_mat("HoundEye", roughness=0.18, metallic=0.0,
                     emission=(1.0, 0.52, 0.08, 1.0), emission_strength=4.6, use_vcol=False)
    m_bone = make_mat("HoundFangs", roughness=0.45, metallic=0.02)

    w_hi = (0.96, 0.96, 0.96)
    w_mid = (0.84, 0.84, 0.84)
    w_low = (0.70, 0.70, 0.70)

    root = bpy.data.objects.new("HoundRoot", None)
    bpy.context.collection.objects.link(root)

    # TORSO (pivot at (0, 0, 0.56)) — smooth sculpted canine ribcage -> tucked waist -> sloped croup
    # Build torso loft along Y axis by creating a Z-loft and rotating 90 deg around X
    torso_loft = create_loft("CanineTorsoCore", [
        # Tail-base rump -> pelvis -> tucked flank -> deep chest -> brisket
        (0.0, 0.02, -0.40, 0.095, 0.090),
        (0.0, 0.03, -0.28, 0.135, 0.125),
        (0.0, 0.02, -0.10, 0.118, 0.105),  # tucked athletic canine abdomen
        (0.0, 0.00, 0.10, 0.155, 0.155),   # deep ribcage
        (0.0, 0.01, 0.26, 0.162, 0.165),   # broad muscular chest
        (0.0, 0.04, 0.38, 0.120, 0.115),   # neck base / brisket
    ], mat=m_hide, rgb=w_hi, segs=14)
    torso_loft.rotation_euler = (math.radians(90), 0, 0)
    torso_loft.location = (0, 0.0, 0.56)

    torso_parts = [
        torso_loft,
        # Muscular shoulder withers ridge
        create_ellipsoid("Withers", (0.145, 0.16, 0.085), (0.0, -0.22, 0.69),
                         segs=12, rings=8, mat=m_hide, rgb=w_low),
        # Exposed charred muscle flank
        create_ellipsoid("FlankMuscleL", (0.045, 0.16, 0.075), (-0.115, 0.12, 0.55),
                         segs=8, rings=6, mat=m_muscle, rgb=w_mid),
        create_ellipsoid("FlankMuscleR", (0.045, 0.16, 0.075), (0.115, 0.12, 0.55),
                         segs=8, rings=6, mat=m_muscle, rgb=w_mid),
        # Subtle recessed ember rib fissures (3 slender strips per side, not giant slabs)
        create_box("EmberRibL1", (0.022, 0.028, 0.11), (-0.152, -0.22, 0.56),
                   rot=(math.radians(18), 0, 0), bevel=0.006, mat=m_ember, rgb=(1.0, 0.4, 0.08)),
        create_box("EmberRibL2", (0.022, 0.026, 0.12), (-0.154, -0.12, 0.55),
                   rot=(math.radians(16), 0, 0), bevel=0.006, mat=m_ember, rgb=(1.0, 0.4, 0.08)),
        create_box("EmberRibL3", (0.020, 0.024, 0.10), (-0.142, -0.02, 0.56),
                   rot=(math.radians(14), 0, 0), bevel=0.006, mat=m_ember, rgb=(1.0, 0.4, 0.08)),
        create_box("EmberRibR1", (0.022, 0.028, 0.11), (0.152, -0.22, 0.56),
                   rot=(math.radians(18), 0, 0), bevel=0.006, mat=m_ember, rgb=(1.0, 0.4, 0.08)),
        create_box("EmberRibR2", (0.022, 0.026, 0.12), (0.154, -0.12, 0.55),
                   rot=(math.radians(16), 0, 0), bevel=0.006, mat=m_ember, rgb=(1.0, 0.4, 0.08)),
        create_box("EmberRibR3", (0.020, 0.024, 0.10), (0.142, -0.02, 0.56),
                   rot=(math.radians(14), 0, 0), bevel=0.006, mat=m_ember, rgb=(1.0, 0.4, 0.08)),
        # Subtle glowing dorsal spine crack
        create_box("EmberSpine", (0.028, 0.42, 0.022), (0.0, 0.02, 0.705),
                   bevel=0.006, mat=m_ember, rgb=(1.0, 0.42, 0.08)),
    ]
    torso = join_objects(torso_parts, "Torso", pivot_world=(0, 0, 0.56))
    torso.parent = root

    # HEAD (pivot at neck base (0, -0.34, 0.66))
    head_parts = [
        # Arched muscular canine neck
        create_limb_segment("CanineNeck", (0.0, -0.32, 0.62), (0.0, -0.47, 0.73), 0.102, 0.084,
                            segs=12, mat=m_hide, rgb=w_hi),
        # Sculpted canine cranium
        create_ellipsoid("CanineSkull", (0.098, 0.125, 0.095), (0.0, -0.51, 0.745),
                         segs=12, rings=8, mat=m_hide, rgb=w_hi),
        # Tapered canine muzzle (upper snout)
        create_limb_segment("CanineMuzzle", (0.0, -0.57, 0.735), (0.0, -0.76, 0.705), 0.066, 0.036,
                            rx_scale=0.92, segs=10, mat=m_hide, rgb=w_mid),
        # Nose pad
        create_ellipsoid("NosePad", (0.028, 0.022, 0.022), (0.0, -0.775, 0.712),
                         segs=8, rings=6, mat=m_hide, rgb=w_low),
        # Hinged lower jaw (snarling slightly open)
        create_limb_segment("CanineJaw", (0.0, -0.55, 0.685), (0.0, -0.73, 0.635), 0.052, 0.028,
                            rx_scale=0.88, segs=8, mat=m_muscle, rgb=w_mid),
        # Restrained inner mouth ember glow
        create_ellipsoid("MouthEmber", (0.034, 0.065, 0.024), (0.0, -0.63, 0.682),
                         segs=8, rings=6, mat=m_ember, rgb=(1.0, 0.4, 0.08)),
        # Upper & lower canine fangs
        create_taper_cyl("FangUL", 0.011, 0.002, 0.048, 6, (-0.032, -0.72, 0.682),
                         rot=(math.radians(174), 0, 0), mat=m_bone, rgb=w_hi),
        create_taper_cyl("FangUR", 0.011, 0.002, 0.048, 6, (0.032, -0.72, 0.682),
                         rot=(math.radians(174), 0, 0), mat=m_bone, rgb=w_hi),
        create_taper_cyl("FangLL", 0.009, 0.002, 0.036, 6, (-0.025, -0.70, 0.658),
                         rot=(math.radians(12), 0, 0), mat=m_bone, rgb=w_hi),
        create_taper_cyl("FangLR", 0.009, 0.002, 0.036, 6, (0.025, -0.70, 0.658),
                         rot=(math.radians(12), 0, 0), mat=m_bone, rgb=w_hi),
        # Pointed alert canine ears (slightly swept back)
        create_taper_cyl("EarL", 0.036, 0.006, 0.145, 6, (-0.078, -0.455, 0.855),
                         rot=(math.radians(-30), math.radians(-16), 0), mat=m_hide, rgb=w_low),
        create_taper_cyl("EarR", 0.036, 0.006, 0.145, 6, (0.078, -0.455, 0.855),
                         rot=(math.radians(-30), math.radians(16), 0), mat=m_hide, rgb=w_low),
        # Glowing amber-orange eyes set beneath brow
        create_ellipsoid("HoundEyeL", (0.018, 0.016, 0.014), (-0.056, -0.595, 0.772),
                         segs=8, rings=6, mat=m_eye, rgb=(1.0, 0.55, 0.1)),
        create_ellipsoid("HoundEyeR", (0.018, 0.016, 0.014), (0.056, -0.595, 0.772),
                         segs=8, rings=6, mat=m_eye, rgb=(1.0, 0.55, 0.1)),
    ]
    head = join_objects(head_parts, "Head", pivot_world=(0, -0.34, 0.66))
    head.parent = torso
    head.location = Vector((0, -0.34, 0.66)) - torso.location

    # TAIL (curved 2-segment canine tail with glowing ember tip)
    tail_parts = [
        create_limb_segment("TailSeg1", (0.0, 0.40, 0.58), (0.0, 0.60, 0.53), 0.036, 0.022,
                            segs=8, mat=m_hide, rgb=w_low),
        create_limb_segment("TailSeg2", (0.0, 0.60, 0.53), (0.0, 0.78, 0.57), 0.022, 0.009,
                            segs=6, mat=m_ember, rgb=(1.0, 0.35, 0.05)),
    ]
    tail = join_objects(tail_parts, "Tail", pivot_world=(0, 0.40, 0.58))
    tail.parent = torso
    tail.location = Vector((0, 0.40, 0.58)) - torso.location

    # FRONT LEGS (anatomical scapula -> elbow -> forearm -> pastern -> multi-toed paw, grounded at z = 0.000)
    def build_front_leg(name, side):
        x = side * 0.145
        sh = (x, -0.24, 0.50)
        el = (x, -0.19, 0.33)
        wr = (x, -0.24, 0.10)
        paw = (x, -0.27, 0.028)
        parts = [
            create_ellipsoid(f"{name}_Sh", (0.058, 0.075, 0.082), (x, -0.23, 0.51),
                             segs=8, rings=6, mat=m_hide, rgb=w_hi),
            create_limb_segment(f"{name}_Upper", sh, el, 0.056, 0.042, segs=8, mat=m_hide, rgb=w_hi),
            create_limb_segment(f"{name}_Fore", el, wr, 0.040, 0.028, segs=8, mat=m_hide, rgb=w_mid),
            create_limb_segment(f"{name}_Pastern", wr, paw, 0.026, 0.024, segs=8, mat=m_hide, rgb=w_low),
            # Multi-toed canine paw grounded cleanly at z = 0.000
            create_ellipsoid(f"{name}_PawBase", (0.042, 0.062, 0.028), (x, -0.285, 0.028),
                             segs=8, rings=6, mat=m_hide, rgb=w_low),
            create_ellipsoid(f"{name}_ToeL", (0.015, 0.028, 0.018), (x - 0.022, -0.335, 0.018),
                             segs=6, rings=5, mat=m_hide, rgb=w_low),
            create_ellipsoid(f"{name}_ToeR", (0.015, 0.028, 0.018), (x + 0.022, -0.335, 0.018),
                             segs=6, rings=5, mat=m_hide, rgb=w_low),
        ]
        leg = join_objects(parts, name, pivot_world=sh)
        leg.parent = root
        return leg

    build_front_leg("FrontLeftLeg", -1)
    build_front_leg("FrontRightLeg", 1)

    # BACK LEGS (curved canine haunch -> stifle -> backward-angled hock -> metatarsal -> paw, grounded at z = 0.000)
    def build_back_leg(name, side):
        x = side * 0.145
        hip = (x, 0.27, 0.52)
        stifle = (x, 0.21, 0.35)
        hock = (x, 0.34, 0.20)
        paw = (x, 0.29, 0.028)
        parts = [
            create_ellipsoid(f"{name}_Hip", (0.068, 0.095, 0.092), (x, 0.26, 0.51),
                             segs=10, rings=6, mat=m_hide, rgb=w_hi),
            create_limb_segment(f"{name}_Thigh", hip, stifle, 0.068, 0.048, segs=8, mat=m_hide, rgb=w_hi),
            create_limb_segment(f"{name}_Crus", stifle, hock, 0.046, 0.030, segs=8, mat=m_hide, rgb=w_mid),
            create_limb_segment(f"{name}_Meta", hock, paw, 0.028, 0.024, segs=8, mat=m_hide, rgb=w_low),
            create_ellipsoid(f"{name}_PawBase", (0.042, 0.062, 0.028), (x, 0.265, 0.028),
                             segs=8, rings=6, mat=m_hide, rgb=w_low),
            create_ellipsoid(f"{name}_ToeL", (0.015, 0.028, 0.018), (x - 0.022, 0.215, 0.018),
                             segs=6, rings=5, mat=m_hide, rgb=w_low),
            create_ellipsoid(f"{name}_ToeR", (0.015, 0.028, 0.018), (x + 0.022, 0.215, 0.018),
                             segs=6, rings=5, mat=m_hide, rgb=w_low),
        ]
        leg = join_objects(parts, name, pivot_world=hip)
        leg.parent = root
        return leg

    build_back_leg("BackLeftLeg", -1)
    build_back_leg("BackRightLeg", 1)

    export_glb("ember_hound.glb")


if __name__ == "__main__":
    build_zombie()
    build_agile_subject()
    build_armored_unit()
    build_ember_hound()
