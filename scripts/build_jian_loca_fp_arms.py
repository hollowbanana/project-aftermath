import bpy
import bmesh
import math
import os
from mathutils import Vector

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color=(0.5, 0.5, 0.5, 1.0), metallic=0.04, roughness=0.72, use_vcol=True):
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


def add_uv_and_vcol(obj, base_rgb, bottom_shade=0.84, top_shade=1.06, noise_amp=0.014, smooth=True):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)

    if smooth:
        for f in bm.faces:
            f.smooth = True

    uv_layer = bm.loops.layers.uv.verify()
    zs = [v.co.z for v in bm.verts]
    zmin = min(zs) if zs else 0.0
    zmax = max(zs) if zs else 1.0
    zspan = max(zmax - zmin, 1e-4)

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
            loop[uv_layer].uv = (u * 2.5 + 0.5, v * 2.5 + 0.5)

    col_layer = bm.loops.layers.color.new("Col")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            t = (co.z - zmin) / zspan
            shade = bottom_shade + (top_shade - bottom_shade) * t
            up_boost = 0.03 * loop.vert.normal.z
            h = math.sin(co.x * 38.0 + co.y * 41.0 + co.z * 35.0) * noise_amp
            s = max(0.55, min(1.14, shade + up_boost + h))
            r = max(0.0, min(1.0, base_rgb[0] * s))
            g = max(0.0, min(1.0, base_rgb[1] * s))
            b = max(0.0, min(1.0, base_rgb[2] * s))
            loop[col_layer] = (r, g, b, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_loft_y(name, rings, mat=None, rgb=(0.95, 0.94, 0.93), segs=10,
                  cap_start=True, cap_end=True, bottom_shade=0.84, top_shade=1.06, smooth=True):
    """
    Creates a smooth sculpted loft along Blender Y axis (Three.js -Z forward / +Z back).
    Each ring is (cx, cy, cz, rx, rz).
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    ring_verts = []
    for cx, cy, cz, rx, rz in rings:
        verts = []
        for i in range(segs):
            ang = (i / segs) * math.pi * 2.0
            vx = cx + math.cos(ang) * rx
            vz = cz + math.sin(ang) * rz
            verts.append(bm.verts.new((vx, cy, vz)))
        ring_verts.append(verts)

    for r in range(len(ring_verts) - 1):
        v0 = ring_verts[r]
        v1 = ring_verts[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((v0[i], v0[ni], v1[ni], v1[i]))

    if cap_start and ring_verts:
        bm.faces.new(list(reversed(ring_verts[0])))
    if cap_end and ring_verts:
        bm.faces.new(ring_verts[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, bottom_shade=bottom_shade, top_shade=top_shade, smooth=smooth)
    return obj


def create_ellipsoid(name, radii, loc, rot=(0, 0, 0), segs=10, rings=6, mat=None,
                     rgb=(0.95, 0.94, 0.93), bottom_shade=0.84, top_shade=1.06, smooth=True):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    rx, ry, rz = radii
    for v in bm.verts:
        v.co.x *= rx
        v.co.y *= ry
        v.co.z *= rz
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.location = loc
    obj.rotation_euler = rot
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, bottom_shade=bottom_shade, top_shade=top_shade, smooth=smooth)
    return obj


def create_box(name, size, loc, rot=(0, 0, 0), bevel=0.0, mat=None,
               rgb=(0.95, 0.94, 0.93), smooth=False):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.location = loc
    obj.rotation_euler = rot
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb, smooth=smooth)
    return obj


def join_objects(objs, name, pivot_world=(0, 0, 0)):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name

    px, py, pz = pivot_world
    mesh = joined.data
    for v in mesh.vertices:
        v.co.x -= px
        v.co.y -= py
        v.co.z -= pz
    mesh.update()
    joined.location = (px, py, pz)
    return joined


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_lights=False,
        export_cameras=False,
        export_materials='EXPORT',
        export_texcoords=True,
        export_normals=True,
        export_vertex_color='ACTIVE',
        export_image_format='AUTO',
        export_image_quality=85,
    )
    print(f"Exported {path}")


def build_fp_arms_lod(lod_name, seg_arm, seg_finger, include_nails, include_watch, include_cuff_folds):
    """
    Builds Jian Loca's dedicated First-Person Arms & Hands rig for a given LOD tier.

    Blender coordinate convention -> Three.js glTF Y-up:
      Blender +X -> Three.js +X (Right)
      Blender +Y -> Three.js -Z (Forward toward weapon muzzle)
      Blender -Y -> Three.js +Z (Backward toward elbow/shoulder)
      Blender +Z -> Three.js +Y (Up)

    Hierarchy per side (Left / Right):
      FP_<Side>Root (empty at resting offset so GLB has minY = 0)
        ├─ FP_<Side>Forearm (pivoted at wrist (0,0,0), extends along -Y Blender / +Z Three.js)
        └─ FP_<Side>Hand    (pivoted at wrist (0,0,0), palm extends along +Y Blender / -Z Three.js)
             ├─ FP_<Side>Thumb1 -> FP_<Side>Thumb2
             ├─ FP_<Side>Index1 -> FP_<Side>Index2
             ├─ FP_<Side>Middle1 -> FP_<Side>Middle2
             ├─ FP_<Side>Ring1 -> FP_<Side>Ring2
             └─ FP_<Side>Pinky1 -> FP_<Side>Pinky2
    """
    clear_scene()

    # Exact material names matching Jian Loca's approved full-body model
    m_skin = make_mat("OperatorSkin", (0.84, 0.68, 0.56, 1.0), metallic=0.02, roughness=0.60)
    m_nail = make_mat("OperatorNail", (0.90, 0.78, 0.70, 1.0), metallic=0.02, roughness=0.42)
    m_jacket = make_mat("OperatorJacket", (0.19, 0.22, 0.20, 1.0), metallic=0.03, roughness=0.84)
    m_belt = make_mat("OperatorBelt", (0.12, 0.13, 0.14, 1.0), metallic=0.12, roughness=0.56)
    m_metal = make_mat("OperatorMetal", (0.61, 0.64, 0.67, 1.0), metallic=0.68, roughness=0.34)

    w_hi = (1.0, 0.99, 0.98)
    w_mid = (0.94, 0.93, 0.92)
    w_low = (0.86, 0.85, 0.84)
    w_cuff_dark = (0.76, 0.77, 0.76)

    # Rest elevation in Blender Z so the whole GLB has minZ = 0.0 (minY = 0.0 in glTF)
    base_z = 0.062

    def build_side(side_name, side):
        # side = -1 for Left, +1 for Right
        # medial = +1 for Left (thumb on +X), -1 for Right (thumb on -X)
        medial = -side
        root_x = side * 0.18
        root_world = (root_x, 0.0, base_z)

        root_empty = bpy.data.objects.new(f"FP_{side_name}Root", None)
        bpy.context.collection.objects.link(root_empty)
        root_empty.location = root_world

        # ------------------------------------------------------------------
        # 1. FOREARM + ROLLED CHARCOAL-OLIVE JACKET SLEEVE (pivoted at wrist)
        #    Extends in Blender -Y (= Three.js +Z toward elbow/shoulder)
        # ------------------------------------------------------------------
        forearm_parts = [
            # Smooth overlapping wrist joint cap (prevents any seam on wrist bend)
            create_ellipsoid(
                f"{side_name}_WristJointCap",
                (0.0265, 0.024, 0.0215),
                (root_x, 0.004, base_z),
                segs=seg_arm, rings=max(4, seg_arm // 2),
                mat=m_skin, rgb=w_mid, bottom_shade=0.86, top_shade=1.04
            ),
            # Anatomically tapered exposed forearm (wrist -> mid-forearm inside rolled cuff)
            create_loft_y(
                f"{side_name}_ForearmSkin",
                [
                    (root_x, 0.006, base_z, 0.0255, 0.0205),
                    (root_x, -0.028, base_z - 0.001, 0.0265, 0.0215),
                    (root_x, -0.075, base_z - 0.002, 0.0305, 0.0260),
                    (root_x, -0.130, base_z - 0.002, 0.0345, 0.0310),
                    (root_x, -0.185, base_z - 0.001, 0.0365, 0.0340),
                    # Extends 2.5cm inside the rolled cuff so zero gap can ever appear!
                    (root_x, -0.210, base_z - 0.001, 0.0340, 0.0320),
                ],
                mat=m_skin, rgb=w_hi, segs=seg_arm,
                cap_start=True, cap_end=True, bottom_shade=0.84, top_shade=1.06
            ),
        ]

        # Rolled Charcoal-Olive Utility Jacket Cuff + Upper Sleeve
        if include_cuff_folds:
            forearm_parts.append(
                create_loft_y(
                    f"{side_name}_RolledCuff",
                    [
                        # Inner cuff lip tucked onto forearm
                        (root_x, -0.162, base_z - 0.001, 0.038, 0.036),
                        # Outer front roll bulge
                        (root_x, -0.172, base_z - 0.001, 0.047, 0.045),
                        # First fold crease
                        (root_x, -0.194, base_z - 0.001, 0.044, 0.042),
                        # Second roll bulge
                        (root_x, -0.214, base_z - 0.001, 0.048, 0.046),
                        # Back transition into sleeve
                        (root_x, -0.236, base_z - 0.001, 0.045, 0.043),
                    ],
                    mat=m_jacket, rgb=w_cuff_dark, segs=seg_arm,
                    cap_start=True, cap_end=False, bottom_shade=0.78, top_shade=1.06
                )
            )
        else:
            forearm_parts.append(
                create_loft_y(
                    f"{side_name}_RolledCuff",
                    [
                        (root_x, -0.165, base_z - 0.001, 0.038, 0.036),
                        (root_x, -0.180, base_z - 0.001, 0.047, 0.045),
                        (root_x, -0.228, base_z - 0.001, 0.046, 0.044),
                    ],
                    mat=m_jacket, rgb=w_cuff_dark, segs=seg_arm,
                    cap_start=True, cap_end=False, bottom_shade=0.78, top_shade=1.05
                )
            )

        # Continuing charcoal-olive sleeve extending smoothly off-screen behind elbow
        forearm_parts.append(
            create_loft_y(
                f"{side_name}_UpperSleeve",
                [
                    (root_x, -0.224, base_z - 0.001, 0.044, 0.042),
                    (root_x, -0.295, base_z - 0.002, 0.049, 0.047),
                    (root_x, -0.375, base_z - 0.003, 0.054, 0.052),
                    (root_x, -0.455, base_z - 0.004, 0.058, 0.056),
                ],
                mat=m_jacket, rgb=w_hi, segs=seg_arm,
                cap_start=False, cap_end=True, bottom_shade=0.80, top_shade=1.06
            )
        )

        # Vintage Cold-War field wristwatch on left wrist (matching full-body Jian Loca)
        if side == -1 and include_watch:
            forearm_parts.append(
                create_loft_y(
                    "Left_WatchStrap",
                    [
                        (root_x, -0.022, base_z - 0.001, 0.0285, 0.0238),
                        (root_x, -0.038, base_z - 0.001, 0.0290, 0.0242),
                    ],
                    mat=m_belt, rgb=w_mid, segs=seg_arm,
                    cap_start=True, cap_end=True, bottom_shade=0.85, top_shade=1.02
                )
            )
            if include_cuff_folds:
                # Brushed steel bezel & dial face on top (+Z Blender / +Y Three.js) of left wrist
                forearm_parts.append(
                    create_box(
                        "Left_WatchCase",
                        (0.022, 0.024, 0.007),
                        (root_x, -0.030, base_z + 0.0235),
                        bevel=0.0012, mat=m_metal, rgb=w_hi, smooth=False
                    )
                )
                forearm_parts.append(
                    create_box(
                        "Left_WatchDial",
                        (0.017, 0.018, 0.003),
                        (root_x, -0.030, base_z + 0.0265),
                        bevel=0.0, mat=m_belt, rgb=w_low, smooth=False
                    )
                )

        forearm_obj = join_objects(forearm_parts, f"FP_{side_name}Forearm", pivot_world=root_world)
        forearm_obj.parent = root_empty
        forearm_obj.location = (0.0, 0.0, 0.0)

        # ------------------------------------------------------------------
        # 2. SCULPTED ANATOMICAL HAND PALM (pivoted at wrist (0,0,0))
        #    Extends in Blender +Y (= Three.js -Z forward)
        # ------------------------------------------------------------------
        palm_parts = [
            # Main metacarpal palm loft (wrist -> mid-palm -> knuckle arch)
            create_loft_y(
                f"{side_name}_PalmBody",
                [
                    (root_x, -0.002, base_z, 0.026, 0.018),
                    (root_x + medial * 0.003, 0.022, base_z - 0.001, 0.035, 0.0155),
                    (root_x + medial * 0.002, 0.052, base_z - 0.001, 0.0385, 0.0145),
                    (root_x, 0.076, base_z + 0.0005, 0.0365, 0.0125),
                    (root_x, 0.082, base_z, 0.032, 0.0095),
                ],
                mat=m_skin, rgb=w_hi, segs=seg_arm,
                cap_start=True, cap_end=True, bottom_shade=0.84, top_shade=1.06
            ),
            # Thenar eminence (thumb base muscle pad on palmar underside)
            create_ellipsoid(
                f"{side_name}_ThenarPad",
                (0.019, 0.028, 0.013),
                (root_x + medial * 0.020, 0.026, base_z - 0.008),
                rot=(0.0, 0.0, medial * math.radians(-18)),
                segs=max(6, seg_arm - 2), rings=max(4, seg_arm // 2),
                mat=m_skin, rgb=w_mid, bottom_shade=0.82, top_shade=1.02
            ),
            # Hypothenar pad (outer palm heel)
            create_ellipsoid(
                f"{side_name}_HypothenarPad",
                (0.014, 0.030, 0.012),
                (root_x - medial * 0.022, 0.032, base_z - 0.006),
                segs=max(6, seg_arm - 2), rings=max(4, seg_arm // 2),
                mat=m_skin, rgb=w_mid, bottom_shade=0.82, top_shade=1.02
            ),
        ]

        # Subtle sculpted MCP knuckles on dorsal ridge
        knuckle_xs = [
            (0.025, 0.076, 0.002),
            (0.008, 0.079, 0.0035),
            (-0.010, 0.076, 0.002),
            (-0.026, 0.070, -0.0005),
        ]
        for idx_k, (kx, ky, kz) in enumerate(knuckle_xs):
            palm_parts.append(
                create_ellipsoid(
                    f"{side_name}_Knuckle_{idx_k}",
                    (0.0095, 0.0095, 0.0088),
                    (root_x + medial * kx, ky, base_z + kz),
                    segs=max(6, seg_finger), rings=4,
                    mat=m_skin, rgb=w_hi, bottom_shade=0.86, top_shade=1.06
                )
            )

        hand_obj = join_objects(palm_parts, f"FP_{side_name}Hand", pivot_world=root_world)
        hand_obj.parent = root_empty
        hand_obj.location = (0.0, 0.0, 0.0)

        # ------------------------------------------------------------------
        # 3. INDIVIDUALLY ARTICULATED FINGERS (2 phalanx nodes each!)
        #    Each segment pivoted cleanly at its joint; negative X rotation
        #    in Three.js curls naturally downward into the palm.
        # ------------------------------------------------------------------
        def build_finger(f_name, mcp_local, len1, len2, r0, r1, r2):
            mx, my, mz = mcp_local
            p1_world = (root_x + mx, my, base_z + mz)
            p2_world = (root_x + mx, my + len1, base_z + mz)

            # Proximal phalanx (MCP -> PIP)
            seg1_parts = [
                create_ellipsoid(
                    f"{side_name}_{f_name}MCP",
                    (r0 * 1.02, r0 * 0.98, r0 * 0.96),
                    p1_world,
                    segs=seg_finger, rings=4,
                    mat=m_skin, rgb=w_mid, bottom_shade=0.85, top_shade=1.04
                ),
                create_loft_y(
                    f"{side_name}_{f_name}Seg1",
                    [
                        (p1_world[0], p1_world[1] - 0.002, p1_world[2], r0, r0 * 0.92),
                        (p1_world[0], p1_world[1] + len1 * 0.5, p1_world[2], (r0 + r1) * 0.48, (r0 + r1) * 0.45),
                        (p1_world[0], p1_world[1] + len1 + 0.002, p1_world[2], r1, r1 * 0.92),
                    ],
                    mat=m_skin, rgb=w_hi, segs=seg_finger,
                    cap_start=True, cap_end=True, bottom_shade=0.85, top_shade=1.05
                ),
            ]
            f1_obj = join_objects(seg1_parts, f"FP_{side_name}{f_name}1", pivot_world=p1_world)
            f1_obj.parent = hand_obj
            f1_obj.location = (mx, my, mz)

            # Distal + middle phalanx (PIP -> fingertip)
            seg2_parts = [
                create_ellipsoid(
                    f"{side_name}_{f_name}PIP",
                    (r1 * 1.03, r1 * 0.98, r1 * 0.96),
                    p2_world,
                    segs=seg_finger, rings=4,
                    mat=m_skin, rgb=w_mid, bottom_shade=0.85, top_shade=1.04
                ),
                create_loft_y(
                    f"{side_name}_{f_name}Seg2",
                    [
                        (p2_world[0], p2_world[1] - 0.002, p2_world[2], r1, r1 * 0.92),
                        (p2_world[0], p2_world[1] + len2 * 0.58, p2_world[2] - 0.0005, (r1 + r2) * 0.50, (r1 + r2) * 0.44),
                        (p2_world[0], p2_world[1] + len2 * 0.90, p2_world[2] - 0.001, r2 * 0.96, r2 * 0.80),
                    ],
                    mat=m_skin, rgb=w_hi, segs=seg_finger,
                    cap_start=True, cap_end=True, bottom_shade=0.85, top_shade=1.05
                ),
                create_ellipsoid(
                    f"{side_name}_{f_name}Tip",
                    (r2 * 0.95, r2 * 1.05, r2 * 0.80),
                    (p2_world[0], p2_world[1] + len2 * 0.92, p2_world[2] - 0.001),
                    segs=seg_finger, rings=4,
                    mat=m_skin, rgb=w_mid, bottom_shade=0.85, top_shade=1.04
                ),
            ]
            if include_nails:
                seg2_parts.append(
                    create_ellipsoid(
                        f"{side_name}_{f_name}Nail",
                        (r2 * 0.72, len2 * 0.24, r2 * 0.28),
                        (p2_world[0], p2_world[1] + len2 * 0.78, p2_world[2] + r2 * 0.68),
                        segs=max(5, seg_finger - 1), rings=3,
                        mat=m_nail, rgb=(0.98, 0.94, 0.90), bottom_shade=0.92, top_shade=1.05
                    )
                )

            f2_obj = join_objects(seg2_parts, f"FP_{side_name}{f_name}2", pivot_world=p2_world)
            f2_obj.parent = f1_obj
            f2_obj.location = (0.0, len1, 0.0)

        # Build Index, Middle, Ring, Pinky
        build_finger("Index",  (medial * 0.025, 0.077, 0.001),  0.038, 0.034, 0.0090, 0.0077, 0.0063)
        build_finger("Middle", (medial * 0.008, 0.080, 0.0025), 0.042, 0.036, 0.0092, 0.0079, 0.0065)
        build_finger("Ring",   (medial * -0.010, 0.077, 0.001), 0.038, 0.033, 0.0086, 0.0074, 0.0060)
        build_finger("Pinky",  (medial * -0.026, 0.071, -0.001), 0.030, 0.026, 0.0076, 0.0065, 0.0053)

        # Build Articulated Thumb (2 segments: Thumb1 from CMC/MCP, Thumb2 distal)
        build_finger("Thumb",  (medial * 0.033, 0.030, -0.006), 0.035, 0.029, 0.0110, 0.0094, 0.0076)

    build_side("Left", -1)
    build_side("Right", 1)

    export_glb(f"jian_loca_fp_arms_{lod_name}.glb")


if __name__ == "__main__":
    build_fp_arms_lod("ultra",  seg_arm=14, seg_finger=8, include_nails=True,  include_watch=True,  include_cuff_folds=True)
    build_fp_arms_lod("medium", seg_arm=10, seg_finger=6, include_nails=True,  include_watch=True,  include_cuff_folds=True)
    build_fp_arms_lod("low",    seg_arm=8,  seg_finger=6, include_nails=False, include_watch=True,  include_cuff_folds=False)
    build_fp_arms_lod("potato", seg_arm=6,  seg_finger=5, include_nails=False, include_watch=False, include_cuff_folds=False)
    print("All 4 Jian Loca First-Person Arms LOD models built successfully.")
