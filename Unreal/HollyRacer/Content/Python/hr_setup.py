"""Holly Wu Race Game - one-time editor setup.

Run inside the Unreal Editor after the C++ project has compiled:
    Tools > Execute Python Script... > Content/Python/hr_setup.py
(or Output Log, Python mode:  exec(open(unreal.Paths.project_content_dir() + "Python/hr_setup.py").read()) )

It creates:
  * /Game/HollyRacer/Materials/M_HR_Surface  - the tintable material every generated surface uses
  * /Game/Maps/L_Track_00 .. L_Track_24      - one map per track, each with an HRTrackActor and a lit, sky-filled environment
Re-running is safe: existing maps are refreshed (track re-pinned to the origin and rebuilt); FORCE = True recreates them.
"""
import unreal

FORCE = False
MAT_DIR = "/Game/HollyRacer/Materials"
MAT_PATH = MAT_DIR + "/M_HR_Surface"
MAT_VC_PATH = MAT_DIR + "/M_HR_SurfaceVC"
NUM_TRACKS = 25

eal = unreal.EditorAssetLibrary
mel = unreal.MaterialEditingLibrary


def log(msg):
    unreal.log("[HollyRacer] " + msg)


def make_surface_material(path=MAT_PATH, vertex_color=False):
    """Tintable surface. The VC variant also multiplies by vertex colour (used by the procedural karts/drivers)."""
    if eal.does_asset_exist(path) and not FORCE:
        log("material exists: " + path)
        return
    if eal.does_asset_exist(path):
        eal.delete_asset(path)
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    mat = tools.create_asset(path.split("/")[-1], MAT_DIR, unreal.Material, unreal.MaterialFactoryNew())
    mat.set_editor_property("two_sided", True)

    def param(cls, name, x, y, default):
        e = mel.create_material_expression(mat, cls, x, y)
        e.set_editor_property("parameter_name", name)
        e.set_editor_property("default_value", default)
        return e

    color = param(unreal.MaterialExpressionVectorParameter, "Color", -900, 0, unreal.LinearColor(0.5, 0.5, 0.5, 1.0))
    rough = param(unreal.MaterialExpressionScalarParameter, "Roughness", -900, 250, 0.6)
    metal = param(unreal.MaterialExpressionScalarParameter, "Metallic", -900, 350, 0.0)
    emis = param(unreal.MaterialExpressionScalarParameter, "Emissive", -900, 450, 0.0)

    # subtle large-scale colour variation so big surfaces don't look flat (world-space noise)
    wp = mel.create_material_expression(mat, unreal.MaterialExpressionWorldPosition, -1300, -250)
    noise = mel.create_material_expression(mat, unreal.MaterialExpressionNoise, -1100, -250)
    noise.set_editor_property("scale", 0.0015)
    noise.set_editor_property("levels", 3)
    noise.set_editor_property("output_min", 0.82)
    noise.set_editor_property("output_max", 1.08)
    mel.connect_material_expressions(wp, "", noise, "Position")
    tint = mel.create_material_expression(mat, unreal.MaterialExpressionMultiply, -600, 0)
    mel.connect_material_expressions(color, "", tint, "A")
    if vertex_color:
        vc = mel.create_material_expression(mat, unreal.MaterialExpressionVertexColor, -1100, 100)
        mel.connect_material_expressions(vc, "", tint, "B")
    else:
        mel.connect_material_expressions(noise, "", tint, "B")
    mel.connect_material_property(tint, "", unreal.MaterialProperty.MP_BASE_COLOR)
    mel.connect_material_property(rough, "", unreal.MaterialProperty.MP_ROUGHNESS)
    mel.connect_material_property(metal, "", unreal.MaterialProperty.MP_METALLIC)

    glow = mel.create_material_expression(mat, unreal.MaterialExpressionMultiply, -600, 450)
    mel.connect_material_expressions(color, "", glow, "A")
    mel.connect_material_expressions(emis, "", glow, "B")
    mel.connect_material_property(glow, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)

    mel.recompile_material(mat)
    eal.save_asset(path)
    log("created " + path)


def make_track_maps():
    les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    with unreal.ScopedSlowTask(NUM_TRACKS, "Building Holly Wu Race Game tracks") as task:
        task.make_dialog(True)
        for i in range(NUM_TRACKS):
            if task.should_cancel():
                break
            path = "/Game/Maps/L_Track_%02d" % i
            task.enter_progress_frame(1, "Track %d / %d" % (i + 1, NUM_TRACKS))
            if eal.does_asset_exist(path) and not FORCE:
                # refresh an existing map: track back at the origin, rebuilt from the current data/code
                les.load_level(path)
                tracks = [a for a in eas.get_all_level_actors() if isinstance(a, unreal.HRTrackActor)]
                if tracks:
                    t = tracks[0]
                    t.set_actor_location_and_rotation(unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0), False, True)
                    t.set_editor_property("track_index", i)
                    t.rebuild()
                    t.build_environment()
                    les.save_current_level()
                    log("refreshed " + path)
                    continue
            elif eal.does_asset_exist(path):
                eal.delete_asset(path)
            les.new_level(path)
            track = eas.spawn_actor_from_class(unreal.HRTrackActor, unreal.Vector(0, 0, 0))
            # the editor drops new actors in front of the camera; the sim works in world space, so pin the track to the origin
            track.set_actor_location_and_rotation(unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0), False, True)
            track.set_editor_property("track_index", i)
            track.rebuild()
            track.build_environment()
            eas.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(0, 0, 200))
            les.save_current_level()
            log("built " + path)
    les.load_level("/Game/Maps/L_Track_00")


def cap_textures(max_size=2048):
    """Downloaded Megascans/Megaplants ship 4K-8K textures. 2K is plenty at racing speed and
    cuts video memory and the download size of the packaged game several times over."""
    reg = unreal.AssetRegistryHelpers.get_asset_registry()
    changed = 0
    for root in ("/Game/Fab", "/Game/Megaplant_Library"):
        if not unreal.EditorAssetLibrary.does_directory_exist(root):
            continue
        for path in unreal.EditorAssetLibrary.list_assets(root, recursive=True, include_folder=False):
            data = unreal.EditorAssetLibrary.find_asset_data(path)
            if str(data.asset_class_path.asset_name) != "Texture2D":
                continue
            tex = data.get_asset()
            if tex is None:
                continue
            w, h = tex.blueprint_get_size_x(), tex.blueprint_get_size_y()
            cur = tex.get_editor_property("max_texture_size")
            if max(w, h) > max_size and (cur == 0 or cur > max_size):
                tex.set_editor_property("max_texture_size", max_size)
                unreal.EditorAssetLibrary.save_loaded_asset(tex, only_if_is_dirty=False)
                changed += 1
    log("capped %d textures to %d px" % (changed, max_size))


cap_textures()
make_surface_material()
make_surface_material(MAT_VC_PATH, vertex_color=True)
make_track_maps()
log("done - press Play (Alt+P). N = next track, Backspace = restart, Esc = pause")
