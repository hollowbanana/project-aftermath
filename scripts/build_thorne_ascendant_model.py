import bpy
import bmesh
import math
import os
from mathutils import Vector

MODELS_DIR = "/workspace/assets/models"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color=(0.5, 0.5, 0.5, 1.0), metallic=0.1, roughness=0.5,
             emission_color=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission_color is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission_color
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_uv_and_vcol(obj, rgb=(1.0, 1.0, 1.0), smooth=True):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    if smooth:
        for f in bm.faces:
            f.smooth = True
    uv_layer = bm.loops.layers.uv.verify()
    col_layer = bm.loops.layers.color.verify()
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
            loop[col_layer] = (rgb[0], rgb[1], rgb[2], 1.0)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_tube(name, p0, p1, r0, r1, segs, mat, rgb):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    v0 = Vector(p0)
    v1 = Vector(p1)
    axis = v1 - v0
    length = max(axis.length, 1e-4)
    z_dir = axis.normalized()
    up = Vector((0, 0, 1)) if abs(z_dir.z) < 0.92 else Vector((1, 0, 0))
    x_dir = up.cross(z_dir).normalized()
    y_dir = z_dir.cross(x_dir).normalized()

    ring0 = []
    ring1 = []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        off0 = (x_dir * ca + y_dir * sa) * r0
        off1 = (x_dir * ca + y_dir * sa) * r1
        ring0.append(bm.verts.new(v0 + off0))
        ring1.append(bm.verts.new(v1 + off1))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((ring0[i], ring0[j], ring1[j], ring1[i]))
    bm.faces.new(list(reversed(ring0)))
    bm.faces.new(ring1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb=rgb, smooth=True)
    return obj


def create_sphere(name, center, radii, segs, rings, mat, rgb):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    cx, cy, cz = center
    rx, ry, rz = radii
    for v in bm.verts:
        v.co = Vector((cx + v.co.x * rx, cy + v.co.y * ry, cz + v.co.z * rz))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb=rgb, smooth=True)
    return obj


def create_ring(name, center, major_r, minor_r, maj_segs, min_segs, rot_xyz, mat, rgb):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = []
    for i in range(maj_segs):
        theta = (i / maj_segs) * math.tau
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(min_segs):
            phi = (j / min_segs) * math.tau
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            ring.append(bm.verts.new(Vector((r * ct, minor_r * sp, r * st))))
        rings.append(ring)
    for i in range(maj_segs):
        ni = (i + 1) % maj_segs
        for j in range(min_segs):
            nj = (j + 1) % min_segs
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj.location = Vector(center)
    obj.rotation_euler = rot_xyz
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)
    obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb=rgb, smooth=True)
    return obj


def join_and_parent(objs, name, parent_obj, pivot_world=None):
    if not objs:
        return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = name
    inv_mat = parent_obj.matrix_world.inverted()
    joined.data.transform(inv_mat)
    joined.location = (0.0, 0.0, 0.0)
    joined.rotation_euler = (0.0, 0.0, 0.0)
    joined.scale = (1.0, 1.0, 1.0)
    joined.parent = parent_obj
    return joined


def build_ascendant_lod(lod_name, seg_hi, seg_lo, include_secondary):
    clear_scene()
    src_glb = os.path.join(MODELS_DIR, f"thorne_{lod_name}.glb")
    if not os.path.exists(src_glb):
        raise FileNotFoundError(f"Missing approved reference model: {src_glb}")

    bpy.ops.import_scene.gltf(filepath=src_glb)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.update()

    # Locate approved rig nodes (all preserved untouched)
    spine = bpy.data.objects.get("Spine")
    head = bpy.data.objects.get("Head")
    left_forearm = bpy.data.objects.get("LeftForearm")
    right_forearm = bpy.data.objects.get("RightForearm")
    left_upper = bpy.data.objects.get("LeftUpperArm")
    right_upper = bpy.data.objects.get("RightUpperArm")

    if not spine or not head:
        raise RuntimeError(f"Expected rig nodes missing in {src_glb}")

    # Dedicated Compound X-12 materials (runtime thorneAscendant.ts upgrades these with dynamic glow)
    m_x12_core = make_mat(
        "AscendantX12Core",
        base_color=(0.35, 0.92, 1.0, 1.0),
        metallic=0.18,
        roughness=0.14,
        emission_color=(0.24, 0.86, 1.0, 1.0),
        emission_strength=2.4,
    )
    m_x12_vein = make_mat(
        "AscendantX12Vein",
        base_color=(0.45, 0.85, 1.0, 1.0),
        metallic=0.12,
        roughness=0.22,
        emission_color=(0.28, 0.72, 1.0, 1.0),
        emission_strength=1.5,
    )
    m_x12_metal = make_mat(
        "AscendantX12Metal",
        base_color=(0.16, 0.20, 0.25, 1.0),
        metallic=0.78,
        roughness=0.28,
    )

    # Note: In Blender after glTF import, character faces +Y (glTF +Z -> Blender -Y? Let's inspect ChimeraBadge world pos!)
    badge = bpy.data.objects.get("ChimeraBadge")
    front_sign = -1.0
    if badge is not None:
        bw = badge.matrix_world.translation
        front_sign = 1.0 if bw.y > 0 else -1.0
    # Compute world positions directly relative to Spine's world matrix
    sp_w = spine.matrix_world.translation

    # 1) Recessed X-12 Bio-Resonance Chest Core (centered cleanly on sternum, clear of ChimeraBadge on right lapel)
    core_center = (sp_w.x + 0.0, sp_w.y + front_sign * 0.136, sp_w.z + 0.255)
    core_orb = create_sphere(
        "X12CoreOrb",
        core_center,
        (0.044, 0.026, 0.052),
        seg_hi,
        max(6, seg_lo),
        m_x12_core,
        (0.45, 0.95, 1.0),
    )

    # 2) Compact Scientific X-12 Containment Harness & Torso Conduit Veins
    harness_parts = [
        core_orb,
        create_ring(
            "X12CoreBezel",
            (core_center[0], core_center[1] - front_sign * 0.004, core_center[2]),
            0.056,
            0.008,
            seg_hi,
            max(6, seg_lo),
            (0.0, 0.0, 0.0),
            m_x12_metal,
            (0.20, 0.24, 0.30),
        ),
        # Collar conduit clamps
        create_tube(
            "X12CollarClampL",
            (sp_w.x - 0.048, sp_w.y + front_sign * 0.118, sp_w.z + 0.315),
            (sp_w.x - 0.088, sp_w.y + front_sign * 0.060, sp_w.z + 0.410),
            0.011,
            0.009,
            seg_lo,
            m_x12_metal,
            (0.22, 0.26, 0.32),
        ),
        create_tube(
            "X12CollarClampR",
            (sp_w.x + 0.048, sp_w.y + front_sign * 0.118, sp_w.z + 0.315),
            (sp_w.x + 0.088, sp_w.y + front_sign * 0.060, sp_w.z + 0.410),
            0.011,
            0.009,
            seg_lo,
            m_x12_metal,
            (0.22, 0.26, 0.32),
        ),
    ]
    if include_secondary:
        # Dorsal stabilizer spine nodes (scientific containment array along upper back, above BackMarking)
        for side in (-1, 1):
            harness_parts.append(
                create_tube(
                    f"X12DorsalNode_{side}",
                    (sp_w.x + side * 0.072, sp_w.y - front_sign * 0.122, sp_w.z + 0.365),
                    (sp_w.x + side * 0.115, sp_w.y - front_sign * 0.145, sp_w.z + 0.435),
                    0.014,
                    0.009,
                    seg_lo,
                    m_x12_metal,
                    (0.20, 0.24, 0.30),
                )
            )
    join_and_parent(harness_parts, "X12ChestHarness", spine)

    # 3) Restrained X-12 Torso Energy Veins branching from the chest core
    vein_parts = [
        create_tube(
            "X12VeinChestUL",
            (sp_w.x - 0.036, sp_w.y + front_sign * 0.132, sp_w.z + 0.280),
            (sp_w.x - 0.135, sp_w.y + front_sign * 0.085, sp_w.z + 0.365),
            0.0065,
            0.0045,
            seg_lo,
            m_x12_vein,
            (0.45, 0.88, 1.0),
        ),
        create_tube(
            "X12VeinChestUR",
            (sp_w.x + 0.036, sp_w.y + front_sign * 0.132, sp_w.z + 0.280),
            (sp_w.x + 0.135, sp_w.y + front_sign * 0.085, sp_w.z + 0.365),
            0.0065,
            0.0045,
            seg_lo,
            m_x12_vein,
            (0.45, 0.88, 1.0),
        ),
        create_tube(
            "X12VeinChestLL",
            (sp_w.x - 0.032, sp_w.y + front_sign * 0.132, sp_w.z + 0.215),
            (sp_w.x - 0.112, sp_w.y + front_sign * 0.105, sp_w.z + 0.115),
            0.0058,
            0.0038,
            seg_lo,
            m_x12_vein,
            (0.45, 0.88, 1.0),
        ),
        create_tube(
            "X12VeinChestLR",
            (sp_w.x + 0.032, sp_w.y + front_sign * 0.132, sp_w.z + 0.215),
            (sp_w.x + 0.112, sp_w.y + front_sign * 0.105, sp_w.z + 0.115),
            0.0058,
            0.0038,
            seg_lo,
            m_x12_vein,
            (0.45, 0.88, 1.0),
        ),
    ]
    join_and_parent(vein_parts, "X12VeinTorso", spine)

    # 4) Forearm X-12 emitter cuffs & restrained sleeve veins
    for side_name, forearm_obj, side in (("L", left_forearm, -1), ("R", right_forearm, 1)):
        if not forearm_obj:
            continue
        fw = forearm_obj.matrix_world.translation
        arm_veins = [
            create_tube(
                f"X12ForearmVein_{side_name}",
                (fw.x + side * 0.032, fw.y + front_sign * 0.020, fw.z - 0.045),
                (fw.x + side * 0.018, fw.y + front_sign * 0.072, fw.z - 0.215),
                0.0055,
                0.0045,
                seg_lo,
                m_x12_vein,
                (0.45, 0.88, 1.0),
            ),
            create_ring(
                f"X12WristEmitter_{side_name}",
                (fw.x + side * 0.012, fw.y + front_sign * 0.068, fw.z - 0.220),
                0.036,
                0.0055,
                seg_lo + 4,
                max(5, seg_lo),
                (math.radians(90), 0.0, 0.0),
                m_x12_vein,
                (0.45, 0.90, 1.0),
            ),
        ]
        join_and_parent(arm_veins, f"X12VeinArm{side_name}", forearm_obj)

    # 5) Subtle restrained temple veins on Head (behind translucent glasses frames, face 100% preserved)
    if include_secondary and head:
        hw = head.matrix_world.translation
        temple_parts = []
        for side in (-1, 1):
            temple_parts.append(
                create_tube(
                    f"X12TempleVein_{side}",
                    (hw.x + side * 0.076, hw.y + front_sign * 0.040, hw.z + 0.145),
                    (hw.x + side * 0.064, hw.y + front_sign * 0.076, hw.z + 0.168),
                    0.0028,
                    0.0020,
                    max(5, seg_lo),
                    m_x12_vein,
                    (0.48, 0.90, 1.0),
                )
            )
        join_and_parent(temple_parts, "X12TempleVeins", head)

    # 6) Subtle shoulder conduit arcs on upper arms (Ultra & Medium)
    if include_secondary:
        for side_name, upper_obj, side in (("L", left_upper, -1), ("R", right_upper, 1)):
            if not upper_obj:
                continue
            uw = upper_obj.matrix_world.translation
            sh_parts = [
                create_tube(
                    f"X12ShoulderVein_{side_name}",
                    (uw.x + side * 0.044, uw.y + front_sign * 0.025, uw.z - 0.020),
                    (uw.x + side * 0.056, uw.y + front_sign * 0.012, uw.z - 0.175),
                    0.0045,
                    0.0038,
                    seg_lo,
                    m_x12_vein,
                    (0.45, 0.88, 1.0),
                )
            ]
            join_and_parent(sh_parts, f"X12ShoulderVein{side_name}", upper_obj)

    out_path = os.path.join(MODELS_DIR, f"thorne_ascendant_{lod_name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_lights=False,
        export_apply=False,
        export_yup=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_image_quality=85,
    )
    print(f"Exported {out_path}")


if __name__ == "__main__":
    build_ascendant_lod("ultra", seg_hi=14, seg_lo=8, include_secondary=True)
    build_ascendant_lod("medium", seg_hi=10, seg_lo=6, include_secondary=True)
    build_ascendant_lod("low", seg_hi=8, seg_lo=6, include_secondary=False)
    build_ascendant_lod("potato", seg_hi=6, seg_lo=5, include_secondary=False)
    print("All 4 Dr. Aris Thorne — ASCENDANT LOD models built successfully.")
