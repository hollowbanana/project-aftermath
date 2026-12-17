import bpy
import bmesh
import math
import os
from mathutils import Vector

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color=(0.5, 0.5, 0.5, 1.0), metallic=0.35, roughness=0.58,
             emission=(0.0, 0.0, 0.0, 1.0), emission_strength=0.0, use_vcol=True, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if alpha < 0.99:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'OPAQUE'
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


def add_uv_and_vcol(obj, base_rgb, bottom_shade=0.52, top_shade=1.10, noise_amp=0.05):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)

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
            h = math.sin(co.x * 21.7 + co.y * 17.3 + co.z * 29.1) * noise_amp
            s = max(0.22, min(1.28, shade + h))
            r = max(0.0, min(1.0, base_rgb[0] * s))
            g = max(0.0, min(1.0, base_rgb[1] * s))
            b = max(0.0, min(1.0, base_rgb[2] * s))
            loop[col_layer] = (r, g, b, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def create_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.018, mat=None, rgb=(0.5, 0.5, 0.5)):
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


def create_cyl(name, radius, depth, segs=14, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, rgb=(0.5, 0.5, 0.5)):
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


def create_taper_cyl(name, r1, r2, depth, segs=12, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, rgb=(0.5, 0.5, 0.5)):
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


def join_and_ground(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # Shift so min_z == 0 exactly (minY == 0 in Three.js)
    min_z = min(v.co.z for v in res.data.vertices)
    if abs(min_z) > 1e-5:
        for v in res.data.vertices:
            v.co.z -= min_z
        res.data.update()
    bpy.context.scene.cursor.location = Vector((0, 0, 0))
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return res


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_lights=False,
        export_image_format='WEBP',
        export_image_quality=85,
        export_attributes=True,
    )
    print(f"Exported {path}")


def add_common_base_and_dispense(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    """
    Cold-War industrial base pedestal, power junction conduit box, reinforced side rails,
    mechanical dispenser chute, and front control console.
    Blender coords: X=width, Y=-front(+Y is back, -Y is front facing +Z in Three.js? Wait:
    In Blender->glTF, +Y in Blender becomes -Z in Three.js, -Y in Blender becomes +Z in Three.js!
    So FRONT of machine = -Y in Blender (+Z in Three.js).
    """
    steel_rgb = (0.34, 0.37, 0.40)
    dark_rgb = (0.12, 0.14, 0.16)
    glass_rgb = (0.68, 0.80, 0.84)

    # Heavy bolted floor plinth (grounded at z=0)
    parts.append(create_box("PlinthBase", (1.16, 0.78, 0.14), (0, 0, 0.07), bevel=0.015, mat=m_dark, rgb=dark_rgb))
    # Corner anchor bolts
    for sx in (-0.52, 0.52):
        for sy in (-0.33, 0.33):
            parts.append(create_cyl(f"Bolt_{sx}_{sy}", 0.03, 0.06, 8, (sx, sy, 0.16), mat=m_steel, rgb=steel_rgb))

    # Main reinforced steel cabinet body (width ~1.06m, depth ~0.68m, height ~2.05m)
    parts.append(create_box("CabinetBody", (1.06, 0.68, 1.92), (0, 0.02, 1.10), bevel=0.025, mat=m_body, rgb=body_rgb))
    # Top armored cap & cooling vents
    parts.append(create_box("TopCap", (1.12, 0.74, 0.12), (0, 0.02, 2.12), bevel=0.018, mat=m_steel, rgb=steel_rgb))

    # Side bumper rails (industrial protection)
    for sx in (-0.56, 0.56):
        parts.append(create_box(f"Rail_{sx}", (0.06, 0.62, 1.72), (sx, 0.02, 1.04), bevel=0.01, mat=m_steel, rgb=steel_rgb))

    # Rear power junction & conduit pipes
    parts.append(create_box("PowerBox", (0.42, 0.14, 0.46), (0.24, 0.40, 0.54), bevel=0.01, mat=m_dark, rgb=dark_rgb))
    parts.append(create_cyl("PowerPipe1", 0.032, 1.45, 10, (-0.34, 0.38, 1.05), mat=m_steel, rgb=steel_rgb))
    parts.append(create_cyl("PowerPipe2", 0.024, 1.25, 10, (-0.24, 0.38, 0.95), mat=m_steel, rgb=steel_rgb))

    # Lower recessed dispensing bay & mechanical chute (-Y is front -> +Z in Three.js)
    parts.append(create_box("DispenseRecess", (0.64, 0.16, 0.42), (0, -0.30, 0.44), bevel=0.012, mat=m_dark, rgb=dark_rgb))
    parts.append(create_box("DispenseTray", (0.68, 0.24, 0.05), (0, -0.34, 0.24), bevel=0.008, mat=m_steel, rgb=steel_rgb))
    parts.append(create_cyl("DispenseNozzle", 0.042, 0.12, 10, (0, -0.32, 0.58), mat=m_steel, rgb=steel_rgb))

    # Mechanical control strip (buttons, dial, status LED)
    parts.append(create_box("ControlPlate", (0.86, 0.08, 0.22), (0, -0.34, 0.82), bevel=0.01, mat=m_steel, rgb=steel_rgb))
    parts.append(create_cyl("DialKnob", 0.045, 0.05, 10, (-0.26, -0.39, 0.82), rot=(math.radians(90), 0, 0), mat=m_dark, rgb=dark_rgb))
    for bx in (-0.06, 0.06, 0.18):
        parts.append(create_box(f"Btn_{bx}", (0.07, 0.04, 0.07), (bx, -0.39, 0.82), bevel=0.006, mat=m_glow, rgb=accent_rgb))
    parts.append(create_cyl("StatusLamp", 0.036, 0.04, 10, (0.33, -0.39, 0.82), rot=(math.radians(90), 0, 0), mat=m_glow, rgb=accent_rgb))

    # Front reinforced display window frame & glass pane
    parts.append(create_box("DisplayFrame", (0.82, 0.08, 0.84), (0, -0.33, 1.44), bevel=0.012, mat=m_dark, rgb=dark_rgb))
    parts.append(create_box("DisplayGlass", (0.72, 0.04, 0.72), (0, -0.35, 1.44), bevel=0.004, mat=m_glass, rgb=glass_rgb))


def build_machine(key, body_rgb, accent_rgb, custom_fn):
    clear_scene()
    m_body = make_mat("StimBody", roughness=0.58, metallic=0.38)
    m_steel = make_mat("StimSteel", roughness=0.42, metallic=0.72)
    m_dark = make_mat("StimDark", roughness=0.68, metallic=0.45)
    m_glass = make_mat("StimGlass", base_color=(0.72, 0.86, 0.90, 1.0), roughness=0.14, metallic=0.12, use_vcol=False, alpha=0.42)
    m_glow = make_mat(
        "StimGlow",
        base_color=(accent_rgb[0], accent_rgb[1], accent_rgb[2], 1.0),
        roughness=0.22,
        metallic=0.15,
        emission=(accent_rgb[0], accent_rgb[1], accent_rgb[2], 1.0),
        emission_strength=2.2,
        use_vcol=False,
    )

    parts = []
    add_common_base_and_dispense(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb)
    custom_fn(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb)
    join_and_ground(parts, f"BioStim_{key}")
    export_glb(f"biostim_{key}.glb")


# 1. Vitality Serum (Juggernog) — Armored crimson medical serum unit with twin pressurized canisters & cross emblem
def custom_vitality(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    # Twin side pressurized medical tanks
    for sx in (-0.64, 0.64):
        parts.append(create_cyl(f"SerumTank_{sx}", 0.11, 1.15, 14, (sx, -0.02, 1.15), mat=m_body, rgb=(0.58, 0.14, 0.14)))
        parts.append(create_cyl(f"TankCapT_{sx}", 0.12, 0.08, 14, (sx, -0.02, 1.74), mat=m_steel, rgb=(0.45, 0.48, 0.52)))
        parts.append(create_cyl(f"TankCapB_{sx}", 0.12, 0.08, 14, (sx, -0.02, 0.56), mat=m_steel, rgb=(0.45, 0.48, 0.52)))
    # Top armored medical dome & cross relief
    parts.append(create_taper_cyl("MedDome", 0.36, 0.28, 0.24, 16, (0, 0.0, 2.28), mat=m_body, rgb=(0.54, 0.13, 0.13)))
    parts.append(create_box("CrossV", (0.10, 0.06, 0.36), (0, -0.37, 1.44), bevel=0.008, mat=m_glow, rgb=accent_rgb))
    parts.append(create_box("CrossH", (0.36, 0.06, 0.10), (0, -0.37, 1.44), bevel=0.008, mat=m_glow, rgb=accent_rgb))
    # Internal glowing serum core column visible through glass
    parts.append(create_cyl("SerumCore", 0.14, 0.64, 12, (0, -0.22, 1.44), mat=m_glow, rgb=accent_rgb))


# 2. Kinetic Loader (Speed Cola) — Emerald green pneumatic dual-chamber autoloader cabinet with top pistons
def custom_reload_stim(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    # Dual internal emerald reagent cylinders
    for sx in (-0.18, 0.18):
        parts.append(create_cyl(f"PneumaticTube_{sx}", 0.11, 0.66, 12, (sx, -0.22, 1.44), mat=m_glow, rgb=accent_rgb))
        parts.append(create_cyl(f"TopPiston_{sx}", 0.08, 0.34, 12, (sx, -0.04, 2.34), mat=m_steel, rgb=(0.50, 0.54, 0.56)))
    # Connecting pneumatic manifold bar on top
    parts.append(create_box("ManifoldBar", (0.64, 0.18, 0.10), (0, -0.04, 2.48), bevel=0.012, mat=m_body, rgb=(0.14, 0.42, 0.24)))
    # Side mechanical spring/lever handle
    parts.append(create_box("SideLever", (0.10, 0.12, 0.52), (0.62, -0.14, 1.24), rot=(0.25, 0, 0), bevel=0.01, mat=m_steel, rgb=(0.48, 0.52, 0.54)))


# 3. Rapid-Fire (Double Tap) — Amber-bronze ballistic ammo-feed cabinet with twin vertical brass barrels
def custom_rapid_fire(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    # Twin vertical brass-colored ballistic conduits flanking front
    for sx in (-0.42, 0.42):
        parts.append(create_cyl(f"BarrelPipe_{sx}", 0.065, 1.85, 12, (sx, -0.34, 1.18), mat=m_steel, rgb=(0.64, 0.48, 0.20)))
    # Top twin drum magazine housing
    for sx in (-0.24, 0.24):
        parts.append(create_cyl(f"Drum_{sx}", 0.18, 0.18, 16, (sx, -0.02, 2.30), rot=(math.radians(90), 0, 0), mat=m_dark, rgb=(0.18, 0.16, 0.14)))
    # Internal twin glowing amber ampoules
    for sx in (-0.15, 0.15):
        parts.append(create_box(f"Ampoule_{sx}", (0.14, 0.12, 0.58), (sx, -0.22, 1.44), bevel=0.015, mat=m_glow, rgb=accent_rgb))


# 4. Emergency Defib (Quick Revive) — Cyan-blue field medical defibrillator station with paddle holsters & beacon
def custom_emergency_defib(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    # Top rotating-style medical beacon housing
    parts.append(create_cyl("BeaconBase", 0.16, 0.10, 14, (0, -0.04, 2.22), mat=m_dark, rgb=(0.14, 0.16, 0.20)))
    parts.append(create_cyl("BeaconLamp", 0.12, 0.18, 14, (0, -0.04, 2.36), mat=m_glow, rgb=accent_rgb))
    # Side defibrillator paddle holsters
    for sx in (-0.61, 0.61):
        parts.append(create_box(f"PaddleHolder_{sx}", (0.12, 0.24, 0.34), (sx, -0.18, 1.24), bevel=0.014, mat=m_dark, rgb=(0.14, 0.18, 0.22)))
        parts.append(create_box(f"PaddlePad_{sx}", (0.14, 0.18, 0.08), (sx, -0.20, 1.06), bevel=0.008, mat=m_steel, rgb=(0.68, 0.72, 0.76)))
    # ECG glowing heart-pulse bar inside display
    parts.append(create_box("EcgScreen", (0.58, 0.08, 0.38), (0, -0.24, 1.48), bevel=0.01, mat=m_glow, rgb=accent_rgb))


# 5. Adrenaline Surge (Stamin-Up) — Yellow-ochre turbine/compressor unit with cooling fins & top exhaust cowl
def custom_adrenaline_surge(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    # Angled top turbine intake cowl
    parts.append(create_box("TurbineCowl", (0.78, 0.54, 0.26), (0, -0.02, 2.30), bevel=0.02, mat=m_body, rgb=(0.66, 0.56, 0.14)))
    parts.append(create_cyl("TurbineFan", 0.16, 0.12, 14, (0, -0.28, 2.30), rot=(math.radians(90), 0, 0), mat=m_glow, rgb=accent_rgb))
    # Horizontal side cooling fins
    for i in range(4):
        fz = 1.08 + i * 0.22
        parts.append(create_box(f"FinL_{i}", (0.10, 0.44, 0.04), (-0.58, 0.0, fz), bevel=0.005, mat=m_steel, rgb=(0.44, 0.46, 0.48)))
        parts.append(create_box(f"FinR_{i}", (0.10, 0.44, 0.04), (0.58, 0.0, fz), bevel=0.005, mat=m_steel, rgb=(0.44, 0.46, 0.48)))
    # Internal vertical yellow-gold surge coil
    parts.append(create_cyl("SurgeCoil", 0.15, 0.62, 12, (0, -0.22, 1.44), mat=m_glow, rgb=accent_rgb))


# 6. Tactical Holster — Teal military armory requisition locker with weapon-rack silhouette & antenna
def custom_tactical_holster(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    # Armored top comms/requisition rack & radio mast
    parts.append(create_box("ReqHeader", (0.94, 0.48, 0.22), (0, 0.02, 2.28), bevel=0.015, mat=m_dark, rgb=(0.14, 0.20, 0.20)))
    parts.append(create_cyl("Antenna", 0.018, 0.48, 8, (0.38, 0.12, 2.58), mat=m_steel, rgb=(0.56, 0.60, 0.62)))
    # Three glowing weapon-slot indicator bars inside display (symbolizing 3rd weapon slot)
    for idx, sz in enumerate((1.24, 1.44, 1.64)):
        parts.append(create_box(f"SlotBar_{idx}", (0.56, 0.08, 0.09), (0, -0.24, sz), bevel=0.008, mat=m_glow, rgb=accent_rgb))


# 7. Precision Optics (Deadshot) — Deep violet optical collimator cabinet with rangefinder lenses on top
def custom_precision_optics(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    # Top twin optical rangefinder hood & lenses
    parts.append(create_box("OpticHood", (0.68, 0.44, 0.24), (0, -0.02, 2.28), bevel=0.018, mat=m_dark, rgb=(0.16, 0.14, 0.22)))
    for sx in (-0.18, 0.18):
        parts.append(create_cyl(f"LensBarrel_{sx}", 0.10, 0.18, 16, (sx, -0.26, 2.28), rot=(math.radians(90), 0, 0), mat=m_steel, rgb=(0.36, 0.38, 0.44)))
        parts.append(create_cyl(f"LensGlow_{sx}", 0.075, 0.04, 16, (sx, -0.35, 2.28), rot=(math.radians(90), 0, 0), mat=m_glow, rgb=accent_rgb))
    # Reticle ring inside display
    parts.append(create_cyl("ReticleCore", 0.22, 0.08, 18, (0, -0.24, 1.44), rot=(math.radians(90), 0, 0), mat=m_glow, rgb=accent_rgb))


# 8. Blast Shield — Heavy hazard-orange ordnance containment cabinet with blast plates & caution crown
def custom_blast_shield(parts, m_body, m_steel, m_dark, m_glass, m_glow, body_rgb, accent_rgb):
    # Heavy bolted side blast-armor plates
    for sx in (-0.58, 0.58):
        parts.append(create_box(f"BlastPlate_{sx}", (0.12, 0.72, 1.45), (sx, 0.0, 1.02), bevel=0.016, mat=m_dark, rgb=(0.18, 0.16, 0.14)))
    # Top blast deflector bunker roof
    parts.append(create_box("BlastHood", (1.16, 0.78, 0.24), (0, 0.0, 2.28), bevel=0.024, mat=m_body, rgb=(0.68, 0.28, 0.10)))
    # Heavy chevron shield emblem glowing in display
    parts.append(create_box("ShieldEmblem", (0.48, 0.10, 0.52), (0, -0.24, 1.44), bevel=0.02, mat=m_glow, rgb=accent_rgb))


MACHINES = [
    ("vitality", (0.48, 0.13, 0.14), (0.92, 0.22, 0.26), custom_vitality),
    ("reload_stim", (0.14, 0.36, 0.22), (0.26, 0.84, 0.46), custom_reload_stim),
    ("rapid_fire", (0.46, 0.32, 0.14), (0.96, 0.64, 0.20), custom_rapid_fire),
    ("emergency_defib", (0.16, 0.34, 0.44), (0.22, 0.84, 0.94), custom_emergency_defib),
    ("adrenaline_surge", (0.48, 0.42, 0.14), (0.95, 0.88, 0.28), custom_adrenaline_surge),
    ("tactical_holster", (0.14, 0.34, 0.34), (0.18, 0.84, 0.75), custom_tactical_holster),
    ("precision_optics", (0.28, 0.18, 0.38), (0.72, 0.36, 1.00), custom_precision_optics),
    ("blast_shield", (0.50, 0.22, 0.12), (1.00, 0.42, 0.16), custom_blast_shield),
]


if __name__ == "__main__":
    for key, body_rgb, accent_rgb, fn in MACHINES:
        build_machine(key, body_rgb, accent_rgb, fn)
    print("Built all 8 distinct Cold-War Bio-Stim dispenser machine GLBs.")
