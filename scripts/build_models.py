import bpy
import bmesh
import math
import os
from mathutils import Vector

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color=(0.5, 0.5, 0.5, 1.0), metallic=0.1, roughness=0.7,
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


def add_uv_and_vcol(obj, base_rgb, bottom_shade=0.55, top_shade=1.12, noise_amp=0.06):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)

    # Box-project UVs so TEXCOORD_0 is always valid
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
            loop[uv_layer].uv = (u * 0.5 + 0.5, v * 0.5 + 0.5)

    # Vertex color AO/gradient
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
            # deterministic subtle variation
            h = math.sin(co.x * 19.3 + co.y * 23.7 + co.z * 31.1) * noise_amp
            s = max(0.2, min(1.3, shade + h))
            r = max(0.0, min(1.0, base_rgb[0] * s))
            g = max(0.0, min(1.0, base_rgb[1] * s))
            b = max(0.0, min(1.0, base_rgb[2] * s))
            loop[col_layer] = (r, g, b, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, mat=None, rgb=(0.5, 0.5, 0.5)):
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
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb)
    return obj


def create_cyl(name, radius, depth, segs=12, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, rgb=(0.5, 0.5, 0.5)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    add_uv_and_vcol(obj, rgb)
    return obj


def create_taper_cyl(name, r1, r2, depth, segs=10, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, rgb=(0.5, 0.5, 0.5)):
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
    add_uv_and_vcol(obj, rgb)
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
    # Apply transforms then move origin to pivot_world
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
# 1. ZOMBIE (Articulated Mutated Test Subject, height ~1.82m)
# ============================================================
def build_zombie():
    clear_scene()
    m_skin = make_mat("ZombieSkin", roughness=0.82, metallic=0.05)
    m_coat = make_mat("LabCoat", roughness=0.9, metallic=0.02)
    m_pants = make_mat("Pants", roughness=0.92, metallic=0.02)
    m_blood = make_mat("Stains", roughness=0.45, metallic=0.05)
    m_eye = make_mat("EyeGlow", roughness=0.2, metallic=0.0, emission=(1.0, 0.25, 0.05, 1.0), emission_strength=4.5, use_vcol=False)

    skin_rgb = (0.36, 0.41, 0.34)
    coat_rgb = (0.28, 0.30, 0.29)
    pants_rgb = (0.14, 0.16, 0.18)
    blood_rgb = (0.38, 0.06, 0.05)
    boot_rgb = (0.09, 0.08, 0.08)

    # Root empty at (0,0,0)
    root = bpy.data.objects.new("ZombieRoot", None)
    bpy.context.collection.objects.link(root)

    # TORSO (pivot at pelvis z=0.88)
    torso_parts = [
        create_box("Chest", (0.44, 0.24, 0.48), (0, 0, 1.18), bevel=0.04, mat=m_coat, rgb=coat_rgb),
        create_box("Pelvis", (0.36, 0.21, 0.22), (0, 0, 0.88), bevel=0.03, mat=m_pants, rgb=pants_rgb),
        create_box("Ribs", (0.22, 0.25, 0.22), (0.03, -0.02, 1.18), bevel=0.02, mat=m_blood, rgb=blood_rgb),
        create_box("Collar", (0.46, 0.25, 0.09), (0, 0, 1.40), bevel=0.02, mat=m_coat, rgb=(0.24, 0.25, 0.24)),
        create_box("CoatTailL", (0.16, 0.22, 0.30), (-0.13, 0.01, 0.82), rot=(0, 0.08, 0), bevel=0.015, mat=m_coat, rgb=coat_rgb),
        create_box("CoatTailR", (0.16, 0.22, 0.26), (0.13, 0.01, 0.84), rot=(0, -0.06, 0), bevel=0.015, mat=m_coat, rgb=coat_rgb),
    ]
    torso = join_objects(torso_parts, "Torso", pivot_world=(0, 0, 0.88))
    torso.parent = root

    # HEAD (pivot at neck z=1.45)
    head_parts = [
        create_taper_cyl("Neck", 0.075, 0.065, 0.14, 10, (0, -0.02, 1.48), mat=m_skin, rgb=skin_rgb),
        create_box("Cranium", (0.23, 0.25, 0.24), (0, -0.03, 1.66), bevel=0.055, mat=m_skin, rgb=skin_rgb),
        create_box("Jaw", (0.17, 0.19, 0.11), (0, -0.06, 1.53), bevel=0.03, mat=m_skin, rgb=(0.30, 0.34, 0.28)),
        create_box("Brow", (0.22, 0.08, 0.05), (0, -0.14, 1.71), bevel=0.015, mat=m_skin, rgb=(0.25, 0.28, 0.23)),
        create_box("EyeL", (0.04, 0.03, 0.025), (-0.055, -0.15, 1.66), bevel=0.005, mat=m_eye, rgb=(1, 0.3, 0.1)),
        create_box("EyeR", (0.04, 0.03, 0.025), (0.055, -0.15, 1.66), bevel=0.005, mat=m_eye, rgb=(1, 0.3, 0.1)),
    ]
    head = join_objects(head_parts, "Head", pivot_world=(0, 0, 1.45))
    head.parent = torso
    head.location = Vector((0, 0, 1.45)) - torso.location

    # LEFT ARM (pivot at shoulder (-0.28, 0, 1.35))
    larm_parts = [
        create_box("LShoulder", (0.14, 0.14, 0.14), (-0.28, 0, 1.35), bevel=0.03, mat=m_coat, rgb=coat_rgb),
        create_taper_cyl("LUpperArm", 0.058, 0.05, 0.34, 8, (-0.30, -0.10, 1.24), rot=(math.radians(45), 0, 0), mat=m_coat, rgb=coat_rgb),
        create_taper_cyl("LForeArm", 0.048, 0.038, 0.32, 8, (-0.30, -0.32, 1.15), rot=(math.radians(78), 0, 0), mat=m_skin, rgb=skin_rgb),
        create_box("LHand", (0.06, 0.11, 0.05), (-0.30, -0.49, 1.13), bevel=0.01, mat=m_blood, rgb=(0.35, 0.22, 0.20)),
    ]
    larm = join_objects(larm_parts, "LeftArm", pivot_world=(-0.28, 0, 1.35))
    larm.parent = torso
    larm.location = Vector((-0.28, 0, 1.35)) - torso.location

    rarm_parts = [
        create_box("RShoulder", (0.14, 0.14, 0.14), (0.28, 0, 1.35), bevel=0.03, mat=m_coat, rgb=coat_rgb),
        create_taper_cyl("RUpperArm", 0.058, 0.05, 0.34, 8, (0.30, -0.10, 1.24), rot=(math.radians(45), 0, 0), mat=m_coat, rgb=coat_rgb),
        create_taper_cyl("RForeArm", 0.048, 0.038, 0.32, 8, (0.30, -0.32, 1.15), rot=(math.radians(78), 0, 0), mat=m_skin, rgb=skin_rgb),
        create_box("RHand", (0.06, 0.11, 0.05), (0.30, -0.49, 1.13), bevel=0.01, mat=m_blood, rgb=(0.35, 0.22, 0.20)),
    ]
    rarm = join_objects(rarm_parts, "RightArm", pivot_world=(0.28, 0, 1.35))
    rarm.parent = torso
    rarm.location = Vector((0.28, 0, 1.35)) - torso.location

    # LEFT LEG (pivot at hip (-0.11, 0, 0.82))
    lleg_parts = [
        create_taper_cyl("LThigh", 0.085, 0.068, 0.42, 8, (-0.11, 0, 0.62), mat=m_pants, rgb=pants_rgb),
        create_taper_cyl("LShin", 0.065, 0.052, 0.40, 8, (-0.11, 0.01, 0.24), mat=m_pants, rgb=(0.12, 0.13, 0.15)),
        create_box("LBoot", (0.11, 0.24, 0.10), (-0.11, -0.04, 0.05), bevel=0.02, mat=m_pants, rgb=boot_rgb),
    ]
    lleg = join_objects(lleg_parts, "LeftLeg", pivot_world=(-0.11, 0, 0.82))
    lleg.parent = root

    rleg_parts = [
        create_taper_cyl("RThigh", 0.085, 0.068, 0.42, 8, (0.11, 0, 0.62), mat=m_pants, rgb=pants_rgb),
        create_taper_cyl("RShin", 0.065, 0.052, 0.40, 8, (0.11, 0.01, 0.24), mat=m_pants, rgb=(0.12, 0.13, 0.15)),
        create_box("RBoot", (0.11, 0.24, 0.10), (0.11, -0.04, 0.05), bevel=0.02, mat=m_pants, rgb=boot_rgb),
    ]
    rleg = join_objects(rleg_parts, "RightLeg", pivot_world=(0.11, 0, 0.82))
    rleg.parent = root

    export_glb("zombie.glb")


# ============================================================
# 2. ORDNANCE LOCKER (Military supply crate with hinged Lid)
# ============================================================
def build_ordnance_locker():
    clear_scene()
    m_metal = make_mat("CrateMetal", roughness=0.55, metallic=0.65)
    m_trim = make_mat("CrateTrim", roughness=0.45, metallic=0.8)
    m_glow = make_mat("CrateGlow", roughness=0.2, metallic=0.1, emission=(0.15, 0.75, 1.0, 1.0), emission_strength=3.0, use_vcol=False)

    root = bpy.data.objects.new("OrdnanceLockerRoot", None)
    bpy.context.collection.objects.link(root)

    body_parts = [
        create_box("Base", (2.1, 0.88, 0.62), (0, 0, 0.31), bevel=0.03, mat=m_metal, rgb=(0.20, 0.24, 0.20)),
        create_box("FootL", (0.28, 0.92, 0.12), (-0.82, 0, 0.06), bevel=0.015, mat=m_trim, rgb=(0.12, 0.13, 0.14)),
        create_box("FootR", (0.28, 0.92, 0.12), (0.82, 0, 0.06), bevel=0.015, mat=m_trim, rgb=(0.12, 0.13, 0.14)),
        create_box("LatchL", (0.12, 0.08, 0.22), (-0.55, -0.45, 0.48), bevel=0.01, mat=m_trim, rgb=(0.55, 0.44, 0.16)),
        create_box("LatchR", (0.12, 0.08, 0.22), (0.55, -0.45, 0.48), bevel=0.01, mat=m_trim, rgb=(0.55, 0.44, 0.16)),
        create_box("GlowTray", (1.85, 0.66, 0.04), (0, 0, 0.61), bevel=0.005, mat=m_glow, rgb=(0.2, 0.8, 1.0)),
    ]
    body = join_objects(body_parts, "CrateBody", pivot_world=(0, 0, 0))
    body.parent = root

    # Hinged Lid (pivot at back edge y=+0.44, z=0.62)
    lid_parts = [
        create_box("LidMain", (2.14, 0.92, 0.18), (0, 0, 0.71), bevel=0.025, mat=m_metal, rgb=(0.24, 0.28, 0.23)),
        create_box("LidRib1", (0.16, 0.94, 0.21), (-0.7, 0, 0.72), bevel=0.015, mat=m_trim, rgb=(0.14, 0.15, 0.16)),
        create_box("LidRib2", (0.16, 0.94, 0.21), (0.7, 0, 0.72), bevel=0.015, mat=m_trim, rgb=(0.14, 0.15, 0.16)),
        create_box("LidStrip", (0.9, 0.12, 0.04), (0, 0, 0.81), bevel=0.005, mat=m_glow, rgb=(0.2, 0.8, 1.0)),
    ]
    lid = join_objects(lid_parts, "CrateLid", pivot_world=(0, 0.44, 0.62))
    lid.parent = root

    export_glb("ordnance_locker.glb")


# ============================================================
# 3. OVERCLOCK STATION (Weapon Upgrade Forge)
# ============================================================
def build_overclock_station():
    clear_scene()
    m_steel = make_mat("ForgeSteel", roughness=0.45, metallic=0.75)
    m_copper = make_mat("ForgeCopper", roughness=0.35, metallic=0.88)
    m_energy = make_mat("ForgeEnergy", roughness=0.15, metallic=0.1, emission=(0.1, 0.85, 1.0, 1.0), emission_strength=4.0, use_vcol=False)

    parts = [
        create_box("Pedestal", (1.9, 1.15, 0.85), (0, 0, 0.425), bevel=0.04, mat=m_steel, rgb=(0.18, 0.20, 0.24)),
        create_box("BackHousing", (1.75, 0.45, 1.45), (0, 0.32, 1.55), bevel=0.04, mat=m_steel, rgb=(0.22, 0.24, 0.28)),
        create_box("PillarL", (0.28, 0.85, 1.35), (-0.76, -0.05, 1.50), bevel=0.03, mat=m_steel, rgb=(0.16, 0.18, 0.22)),
        create_box("PillarR", (0.28, 0.85, 1.35), (0.76, -0.05, 1.50), bevel=0.03, mat=m_steel, rgb=(0.16, 0.18, 0.22)),
        create_box("Canopy", (1.92, 0.96, 0.26), (0, 0.02, 2.26), bevel=0.04, mat=m_steel, rgb=(0.20, 0.22, 0.26)),
        create_cyl("CoilL", 0.14, 1.0, 12, (-0.52, -0.05, 1.42), mat=m_copper, rgb=(0.68, 0.36, 0.18)),
        create_cyl("CoilR", 0.14, 1.0, 12, (0.52, -0.05, 1.42), mat=m_copper, rgb=(0.68, 0.36, 0.18)),
        create_box("WeaponCradle", (0.86, 0.48, 0.12), (0, -0.18, 0.91), bevel=0.02, mat=m_energy, rgb=(0.1, 0.85, 1.0)),
        create_box("CoreStrip", (1.1, 0.08, 0.85), (0, 0.08, 1.48), bevel=0.01, mat=m_energy, rgb=(0.1, 0.85, 1.0)),
    ]
    join_objects(parts, "OverclockStation", pivot_world=(0, 0, 0))
    export_glb("overclock_station.glb")


# ============================================================
# 4. BIO-STIM MACHINE (Retro-industrial dispenser)
# ============================================================
def build_biostim_machine():
    clear_scene()
    m_body = make_mat("StimBody", roughness=0.42, metallic=0.55)
    m_dark = make_mat("StimDark", roughness=0.6, metallic=0.7)
    m_glow = make_mat("StimGlow", roughness=0.2, metallic=0.1, emission=(0.95, 0.95, 0.95, 1.0), emission_strength=2.5, use_vcol=False)

    parts = [
        create_box("Cabinet", (1.05, 0.78, 2.15), (0, 0, 1.075), bevel=0.04, mat=m_body, rgb=(0.24, 0.26, 0.29)),
        create_box("TopCap", (1.12, 0.84, 0.18), (0, 0, 2.22), bevel=0.03, mat=m_dark, rgb=(0.14, 0.15, 0.17)),
        create_box("DispenseBay", (0.76, 0.16, 0.42), (0, -0.36, 0.52), bevel=0.02, mat=m_dark, rgb=(0.08, 0.09, 0.10)),
        create_box("DisplayPanel", (0.82, 0.08, 0.92), (0, -0.38, 1.48), bevel=0.02, mat=m_glow, rgb=(0.9, 0.95, 1.0)),
        create_cyl("SidePipeL", 0.06, 1.7, 10, (-0.56, 0.05, 1.05), mat=m_dark, rgb=(0.30, 0.32, 0.34)),
        create_cyl("SidePipeR", 0.06, 1.7, 10, (0.56, 0.05, 1.05), mat=m_dark, rgb=(0.30, 0.32, 0.34)),
    ]
    join_objects(parts, "BioStimMachine", pivot_world=(0, 0, 0))
    export_glb("biostim_machine.glb")


# ============================================================
# 5. ELECTRICAL GENERATOR (Power Station turbine)
# ============================================================
def build_generator():
    clear_scene()
    m_iron = make_mat("GenIron", roughness=0.52, metallic=0.78)
    m_copper = make_mat("GenCopper", roughness=0.35, metallic=0.88)
    m_warn = make_mat("GenWarn", roughness=0.5, metallic=0.3)

    parts = [
        create_box("Skid", (2.6, 1.4, 0.24), (0, 0, 0.12), bevel=0.02, mat=m_iron, rgb=(0.14, 0.15, 0.16)),
        create_cyl("TurbineDrum", 0.62, 1.9, 16, (-0.15, 0, 0.92), rot=(0, math.radians(90), 0), mat=m_iron, rgb=(0.24, 0.27, 0.25)),
        create_cyl("CoilRing1", 0.68, 0.18, 16, (-0.65, 0, 0.92), rot=(0, math.radians(90), 0), mat=m_copper, rgb=(0.65, 0.35, 0.16)),
        create_cyl("CoilRing2", 0.68, 0.18, 16, (0.35, 0, 0.92), rot=(0, math.radians(90), 0), mat=m_copper, rgb=(0.65, 0.35, 0.16)),
        create_box("ControlBox", (0.65, 1.05, 1.35), (0.98, 0, 0.88), bevel=0.03, mat=m_warn, rgb=(0.22, 0.24, 0.26)),
        create_cyl("Exhaust1", 0.12, 1.4, 10, (-0.5, 0.42, 1.65), mat=m_iron, rgb=(0.18, 0.19, 0.20)),
        create_cyl("Exhaust2", 0.12, 1.4, 10, (0.1, 0.42, 1.65), mat=m_iron, rgb=(0.18, 0.19, 0.20)),
    ]
    join_objects(parts, "Generator", pivot_world=(0, 0, 0))
    export_glb("generator.glb")


# ============================================================
# 6. EMBER HOUND (Articulated 4-legged charred fiery canine)
# ============================================================
def build_ember_hound():
    clear_scene()
    m_charred = make_mat("HoundCharred", roughness=0.88, metallic=0.06)
    m_muscle = make_mat("HoundMuscle", roughness=0.72, metallic=0.08)
    m_ember = make_mat("EmberCore", roughness=0.25, metallic=0.05, emission=(1.0, 0.34, 0.04, 1.0), emission_strength=4.8, use_vcol=False)
    m_eye = make_mat("HoundEye", roughness=0.15, metallic=0.0, emission=(1.0, 0.55, 0.08, 1.0), emission_strength=6.5, use_vcol=False)
    m_bone = make_mat("HoundFangs", roughness=0.45, metallic=0.05)

    char_rgb = (0.11, 0.09, 0.09)
    dark_char = (0.07, 0.06, 0.06)
    muscle_rgb = (0.26, 0.10, 0.07)
    fang_rgb = (0.78, 0.72, 0.62)

    root = bpy.data.objects.new("HoundRoot", None)
    bpy.context.collection.objects.link(root)

    # TORSO (pivot at center of mass (0, 0, 0.56))
    # Front faces -Y in Blender (+Z in Three.js)
    torso_parts = [
        # Deep muscular chest / ribcage
        create_box("Chest", (0.34, 0.44, 0.30), (0, -0.16, 0.56), rot=(math.radians(8), 0, 0), bevel=0.055, mat=m_charred, rgb=char_rgb),
        # Glowing molten fissure core inside ribcage
        create_box("EmberRibsL", (0.04, 0.28, 0.14), (-0.165, -0.15, 0.56), bevel=0.01, mat=m_ember, rgb=(1.0, 0.38, 0.06)),
        create_box("EmberRibsR", (0.04, 0.28, 0.14), (0.165, -0.15, 0.56), bevel=0.01, mat=m_ember, rgb=(1.0, 0.38, 0.06)),
        create_box("EmberSpine", (0.07, 0.52, 0.05), (0, 0.02, 0.71), bevel=0.015, mat=m_ember, rgb=(1.0, 0.42, 0.08)),
        # Narrow lean abdomen & pelvis
        create_box("Waist", (0.25, 0.34, 0.22), (0, 0.16, 0.56), rot=(math.radians(-6), 0, 0), bevel=0.045, mat=m_muscle, rgb=muscle_rgb),
        create_box("Rump", (0.28, 0.24, 0.24), (0, 0.32, 0.57), bevel=0.045, mat=m_charred, rgb=char_rgb),
        # Shoulder hump / charred ridge
        create_box("Withers", (0.30, 0.24, 0.12), (0, -0.22, 0.71), bevel=0.03, mat=m_charred, rgb=dark_char),
    ]
    torso = join_objects(torso_parts, "Torso", pivot_world=(0, 0, 0.56))
    torso.parent = root

    # HEAD (pivot at neck base (0, -0.34, 0.66))
    head_parts = [
        create_taper_cyl("Neck", 0.10, 0.085, 0.22, 10, (0, -0.37, 0.68), rot=(math.radians(52), 0, 0), mat=m_charred, rgb=char_rgb),
        create_box("Skull", (0.21, 0.24, 0.19), (0, -0.49, 0.74), bevel=0.045, mat=m_charred, rgb=char_rgb),
        create_box("SnoutTop", (0.13, 0.22, 0.10), (0, -0.66, 0.73), rot=(math.radians(6), 0, 0), bevel=0.025, mat=m_charred, rgb=dark_char),
        create_box("JawLow", (0.11, 0.19, 0.06), (0, -0.63, 0.64), rot=(math.radians(-16), 0, 0), bevel=0.015, mat=m_muscle, rgb=muscle_rgb),
        # Glowing throat/mouth magma interior
        create_box("MouthGlow", (0.08, 0.12, 0.05), (0, -0.60, 0.68), bevel=0.01, mat=m_ember, rgb=(1.0, 0.4, 0.06)),
        # Fangs
        create_taper_cyl("FangL", 0.014, 0.003, 0.06, 6, (-0.042, -0.72, 0.68), rot=(math.radians(180), 0, 0), mat=m_bone, rgb=fang_rgb),
        create_taper_cyl("FangR", 0.014, 0.003, 0.06, 6, (0.042, -0.72, 0.68), rot=(math.radians(180), 0, 0), mat=m_bone, rgb=fang_rgb),
        # Swept-back pointed canine ears
        create_taper_cyl("EarL", 0.042, 0.008, 0.15, 6, (-0.095, -0.43, 0.86), rot=(math.radians(-38), math.radians(-18), 0), mat=m_charred, rgb=dark_char),
        create_taper_cyl("EarR", 0.042, 0.008, 0.15, 6, (0.095, -0.43, 0.86), rot=(math.radians(-38), math.radians(18), 0), mat=m_charred, rgb=dark_char),
        # Glowing fiery eyes
        create_box("EyeL", (0.045, 0.035, 0.032), (-0.072, -0.59, 0.78), bevel=0.006, mat=m_eye, rgb=(1.0, 0.55, 0.1)),
        create_box("EyeR", (0.045, 0.035, 0.032), (0.072, -0.59, 0.78), bevel=0.006, mat=m_eye, rgb=(1.0, 0.55, 0.1)),
    ]
    head = join_objects(head_parts, "Head", pivot_world=(0, -0.34, 0.66))
    head.parent = torso
    head.location = Vector((0, -0.34, 0.66)) - torso.location

    # TAIL (pivot at rump (0, 0.42, 0.58))
    tail_parts = [
        create_taper_cyl("TailBase", 0.038, 0.022, 0.26, 8, (0, 0.52, 0.56), rot=(math.radians(-72), 0, 0), mat=m_charred, rgb=dark_char),
        create_taper_cyl("TailTip", 0.022, 0.008, 0.22, 6, (0, 0.70, 0.51), rot=(math.radians(-82), 0, 0), mat=m_ember, rgb=(1.0, 0.35, 0.05)),
    ]
    tail = join_objects(tail_parts, "Tail", pivot_world=(0, 0.42, 0.58))
    tail.parent = torso
    tail.location = Vector((0, 0.42, 0.58)) - torso.location

    # FRONT LEGS (pivots at shoulders (±0.17, -0.24, 0.50), grounded at z = 0)
    def build_front_leg(name, side):
        x = side * 0.17
        parts = [
            create_taper_cyl(f"{name}_Upper", 0.068, 0.048, 0.28, 8, (x, -0.23, 0.39), rot=(math.radians(-10), 0, 0), mat=m_charred, rgb=char_rgb),
            create_taper_cyl(f"{name}_Lower", 0.046, 0.034, 0.27, 8, (x, -0.25, 0.16), rot=(math.radians(8), 0, 0), mat=m_charred, rgb=dark_char),
            create_box(f"{name}_Paw", (0.085, 0.14, 0.06), (x, -0.28, 0.03), bevel=0.015, mat=m_charred, rgb=dark_char),
        ]
        leg = join_objects(parts, name, pivot_world=(x, -0.24, 0.50))
        leg.parent = root
        return leg

    build_front_leg("FrontLeftLeg", -1)
    build_front_leg("FrontRightLeg", 1)

    # BACK LEGS (pivots at hips (±0.16, 0.28, 0.52), grounded at z = 0)
    def build_back_leg(name, side):
        x = side * 0.16
        parts = [
            create_taper_cyl(f"{name}_Haunch", 0.082, 0.054, 0.30, 8, (x, 0.28, 0.40), rot=(math.radians(18), 0, 0), mat=m_charred, rgb=char_rgb),
            create_taper_cyl(f"{name}_Shin", 0.048, 0.034, 0.28, 8, (x, 0.33, 0.17), rot=(math.radians(-14), 0, 0), mat=m_charred, rgb=dark_char),
            create_box(f"{name}_Paw", (0.085, 0.14, 0.06), (x, 0.29, 0.03), bevel=0.015, mat=m_charred, rgb=dark_char),
        ]
        leg = join_objects(parts, name, pivot_world=(x, 0.28, 0.52))
        leg.parent = root
        return leg

    build_back_leg("BackLeftLeg", -1)
    build_back_leg("BackRightLeg", 1)

    export_glb("ember_hound.glb")


if __name__ == "__main__":
    build_zombie()
    build_ordnance_locker()
    build_overclock_station()
    build_biostim_machine()
    build_generator()
    build_ember_hound()

