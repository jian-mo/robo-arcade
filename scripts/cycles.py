"""Offline Cycles pass. Run with Blender in background mode on a studio export."""
import argparse
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector, Matrix

parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path)
parser.add_argument("--frame", type=int, default=0, help="1-based still frame, zero for animation")
parser.add_argument("--width", type=int, default=1920)
parser.add_argument("--samples", type=int, default=32)
parser.add_argument("--gpu", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--")+1:])
folder = args.folder.resolve()
data = json.loads((folder/"shots.json").read_text())
shots = data["shots"]
if args.width < 320 or args.width > 7680 or not 0 <= args.frame <= len(shots):
    raise ValueError("Invalid image width or frame")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.render.fps = data["fps"]
scene.frame_start, scene.frame_end = 0, len(shots)-1
scene.render.resolution_x = args.width
scene.render.resolution_y = round(args.width * 9/16)
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.compression = 6
scene.render.film_transparent = False
scene.render.use_persistent_data = True
scene.cycles.samples = args.samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.transparent_max_bounces = 18
scene.cycles.sample_clamp_indirect = 4
if args.gpu:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
        try:
            prefs.compute_device_type = kind
            prefs.refresh_devices()
        except (TypeError, RuntimeError):
            continue
        if any(d.type == kind for d in prefs.devices):
            for device in prefs.devices:
                device.use = device.type == kind
            scene.cycles.device = "GPU"
            if kind == "OPTIX":
                scene.cycles.denoiser = "OPTIX"
            print("Cycles renderer", kind, flush=True)
            break
scene.world = bpy.data.worlds.new("December sky")
scene.world.color = (.19, .22, .28)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
bpy.ops.import_scene.gltf(filepath=str(folder/"shop.glb"), import_shading="NORMALS")
# Blender converts glTF from Y-up. Use that same rotation on camera and light vectors.
def vector(point):
    x, y, z = point
    return Vector((x, -z, y))

def area(name, point, watts, size, rgb):
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.size, light.color = watts, size, rgb
    lamp = bpy.data.objects.new(name, light)
    scene.collection.objects.link(lamp)
    lamp.location = vector(point)
    lamp.rotation_euler = (vector((.46, 0, .18)) - lamp.location).to_track_quat("-Z", "Y").to_euler()

area("Counter softbox", (.93, -.51, .9), 12, .65, (1, .78, .58))
area("Window", (.14, .35, .72), 10, .48, (.63, .77, 1))
area("Shop lights", (.75, .51, .56), 4, .37, (1, .72, .47))
lens = bpy.data.cameras.new("Workshop")
cam = bpy.data.objects.new("Director", lens)
scene.collection.objects.link(cam)
scene.camera = cam
lens.clip_start = .005
lens.dof.use_dof = True
lens.dof.aperture_fstop = 5.6
for i, shot in enumerate(shots):
    eye, focus = vector(shot["eye"]), vector(shot["subject"])
    cam.location = eye
    # Local Z in the original scene points towards -Y after import.
    direction = (focus-eye).normalized()
    right = direction.cross(Vector((0,-1,0))).normalized()
    up = right.cross(direction)
    cam.rotation_euler = Matrix((right,up,-direction)).transposed().to_euler()
    lens.dof.focus_distance = (eye-focus).length
    lens.lens = lens.sensor_width * lens.dof.focus_distance / shot["width"]
    cam.keyframe_insert(data_path="location", frame=i)
    cam.keyframe_insert(data_path="rotation_euler", frame=i)
    lens.keyframe_insert(data_path="lens", frame=i)
    lens.dof.keyframe_insert(data_path="focus_distance", frame=i)
# Keep shared glTF action slots at their original zero-based timestamps.
if args.frame:
    scene.frame_set(args.frame-1)
    scene.render.filepath = str(folder/f"still-{args.frame}.png")
    bpy.ops.render.render(write_still=True)
else:
    scene.render.filepath = str(folder/"frames"/"shot-")
    bpy.ops.render.render(animation=True)
