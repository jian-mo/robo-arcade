"""From the repo root, run Blender -b --factory-startup -P scripts/jukebox.py.
Bakes the face of the shelf model with an orthographic 2.16 x 2.70 projection.
Append -- beauty for a separate three-quarter product render and editable .blend.
"""
from math import cos, sin, pi, sqrt
from pathlib import Path
import sys
import bpy as b
from mathutils import Vector

out = Path('.cache').resolve()
out.mkdir(exist_ok=True)
beauty = 'beauty' in sys.argv
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32 if beauty else 16
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 7
scene.cycles.sample_clamp_indirect = 6
try:
    p = b.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    if any(d.use for d in p.devices):
        scene.cycles.device = 'GPU'
except (TypeError, RuntimeError):
    pass
scene.world = b.data.worlds.new('Window fill')
scene.world.color = (.24, .28, .34)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.film_transparent = not beauty
scene.render.resolution_x, scene.render.resolution_y = (1120,1400) if beauty else (832,1040)
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'

def finish(name, rgb, metal=0, rough=.32, light=0, coat=.18):
    m = b.data.materials.new(name)
    m.use_nodes = True
    f = m.node_tree.nodes.get('Principled BSDF').inputs
    f['Base Color'].default_value = (*rgb,1)
    f['Metallic'].default_value = metal
    f['Roughness'].default_value = rough
    f['Coat Weight'].default_value = coat
    f['Emission Color'].default_value = (*rgb,1)
    f['Emission Strength'].default_value = light
    return m

def grain(mat, a, z, scale):
    n,link = mat.node_tree.nodes,mat.node_tree.links.new
    vec = n.new('ShaderNodeVectorMath')
    vec.operation = 'MULTIPLY'
    vec.inputs[1].default_value = scale
    link(n.new('ShaderNodeTexCoord').outputs['Generated'],vec.inputs[0])
    noise = n.new('ShaderNodeTexNoise')
    noise.inputs['Detail'].default_value = 5
    noise.inputs['Distortion'].default_value = 1.3
    link(vec.outputs[0],noise.inputs[0])
    ramp = n.new('ShaderNodeValToRGB')
    for e,pos,c in zip(ramp.color_ramp.elements,(.27,.74),(a,z)):
        e.position = pos
        e.color = (*c,1)
    link(noise.outputs[0],ramp.inputs[0])
    link(ramp.outputs[0],n.get('Principled BSDF').inputs['Base Color'])

wood = finish('Oiled walnut',(.21,.06,.02),.08,.27,coat=.38)
grain(wood,(.026,.006,.004),(.31,.073,.02),(11,8,1))
red = finish('Oxblood enamel',(.29,.008,.009),.2,.22,coat=.6)
blue = finish('Petrol enamel',(.006,.073,.065),.28,.22,coat=.55)
brass = finish('Honey brass',(.88,.51,.155),.91,.235)
chrome = finish('Nickel',(.74,.76,.72),.94,.16)
black = finish('Vinyl',(.009,.006,.008),.12,.23)
cream = finish('Bakelite',(.94,.74,.41),.06,.26,.24)
opal = finish('Illuminated opal', (1,.54,.14),.06,.21,2.8)
cherry = finish('Cherry lens',(1,.032,.008),.1,.2,1.65)
aqua = finish('Sea glass',(.03,.85,.64),.08,.25,1.5)
linen = finish('Speaker cloth',(.12,.051,.02),0,.82)
grain(linen,(.03,.007,.001),(.28,.112,.039),(48,2,45))
glass = finish('Domed glass',(.86,.96,1),0,.08,coat=0)
glass.node_tree.nodes.get('Principled BSDF').inputs['Transmission Weight'].default_value = 1

def part(o,m):
    o.name = m.name
    o.data.materials.append(m)
    return o

def solid(points, y, depth, m, bevel):
    verts = [(x,d,z) for d in (y-depth/2,y+depth/2) for x,z in points]
    k = len(points)
    faces = [list(range(k)),list(reversed(range(k,k*2)))]
    for i in range(k):
        j = (i+1)%k
        faces.append((j,i,i+k,j+k))
    mesh = b.data.meshes.new(m.name)
    mesh.from_pydata(verts,[],faces)
    o = b.data.objects.new(m.name,mesh)
    scene.collection.objects.link(o)
    if bevel:
        mod = o.modifiers.new('Rolled edge','BEVEL')
        mod.width,mod.segments = bevel,4
        mod.harden_normals = True
        o.modifiers.new('Polish','WEIGHTED_NORMAL')
    return part(o,m)

def box(x,y,z,w,d,h,m,r=.006):
    a,c = w/2,h/2
    return solid([(x-a,z-c),(x+a,z-c),(x+a,z+c),(x-a,z+c)],y,d,m,r)

def arc(r):
    return [(r*cos(i*pi/80),1.60+r*sin(i*pi/80)) for i in range(81)]

def arch(r,y,d,bottom,m):
    solid([(-r,bottom),(r,bottom)]+arc(r),y,d,m,.026)

def cord(points,r,m):
    c = b.data.curves.new(m.name,'CURVE')
    c.dimensions = '3D'
    c.bevel_depth,c.bevel_resolution,c.use_fill_caps = r,4,True
    s = c.splines.new('POLY')
    s.points.add(len(points)-1)
    for p,co in zip(s.points,points):
        p.co = (*co,1)
    o = b.data.objects.new(m.name,c)
    scene.collection.objects.link(o)
    return part(o,m)

def disk(x,y,z,r,d,m,axis=True):
    b.ops.mesh.primitive_cylinder_add(vertices=72,radius=r,depth=d,location=(x,y,z),rotation=(pi/2 if axis else 0,0,0))
    o = part(b.context.object,m)
    mod = o.modifiers.new('Lip','BEVEL')
    mod.width,mod.segments = min(.004,d*.2),3
    return o

arch(1,0,1.20,.035,wood)
arch(.965,-.603,.042,.079,brass)
arch(.936,-.633,.042,.106,red)
arch(.719,-.654,.062,.13,blue)
arch(.64,-.689,.032,1.275,black)
for i,(w,z,d,h,m) in enumerate([(2.10,.05,1.39,.10,black),(2.08,.119,1.43,.051,brass),(2.04,.18,1.405,.083,wood),(2.055,.23,1.45,.024,chrome)]):
    box(0,-.048,z,w,d,h,m,.017)
# Curved opal light pipes, pinstriping and die-cast collars
for radius,y,t,m in [(.957,-.655,.029,brass),(.883,-.689,.065,opal),(.811,-.715,.015,chrome),(.78,-.696,.023,cherry),(.736,-.693,.022,brass),(.692,-.695,.015,aqua),(.651,-.713,.025,chrome)]:
    cord([(x,y,z) for x,z in [(radius,.24)]+arc(radius)+[(-radius,.24)]],t,m)
for s in (-1,1):
    for z in (.306,1.02,1.606):
        box(s*.815,-.722,z,.348,.155,.11,brass,.03)
        box(s*.815,-.804,z,.31,.021,.044,black)
        for k in range(-4,5):
            box(s*.815+k*.03,-.815,z,.014,.016,.042,chrome)
    for i in range(1,5):
        a=i*pi/5
        cord([(s*r*cos(a),-.746,1.60+r*sin(a)) for r in (.817,.956)],.009,brass)
    for j in range(3):
        box(s*1.001,-.372+j*.095,1.00,.014,.022,1.53,brass)
# Diamond grille with waterfall bars and a fluted fan
box(0,-.703,.652,1.28,.043,.841,linen)
for sign in (-1,1):
    for j in range(-9,10):
        t = j*.121
        a,z = max(-.622,t-.398),min(.622,t+.398)
        if a<z:
            cord([(x,-.734,.643+sign*(x-t)) for x in (a,z)],.008,brass)
    for j in range(4):
        u=.053+j*.046
        cord([(sign*u,-.765,.242),(sign*u,-.765,.62),(sign*(.435+j*.05),-.765,1.024)],.018,chrome if j%2 else brass)
    cord([(sign*.577,-.749,.252),(sign*.577,-.749,1.018)],.018,brass)
for r,d,m in [(.145,-.777,brass),(.116,-.799,black),(.094,-.816,red),(.036,-.839,opal)]:
    disk(0,d,.64,r,.034,m)
# Record changer behind a curved transparent shield
for j in range(8):
    disk(0,-.801,1.418+.021*j,.30,.018,black,False)
disk(0,-.80,1.59,.12,.017,red,False)
disk(0,-.80,1.65,.046,.13,chrome,False)
for s in (-1,1):
    box(s*.457,-.848,1.593,.125,.14,.409,brass,.035)
    for z in (1.46,1.56,1.66,1.76):
        disk(s*.457,-.929,z,.036,.02,aqua if z>1.6 else cherry)
for r,y,m in [(.35,-.75,brass),(.325,-.769,black),(.29,-.786,red),(.26,-.807,black),(.145,-.825,cream),(.122,-.843,red),(.046,-.868,brass)]:
    disk(0,y,1.854,r,.031,m)
for i in range(16):
    a = pi*i/15
    disk(.377*cos(a),-.764,1.83+.377*sin(a),.016,.015,opal)
cord([(.415,-.936,1.745),(.274,-.946,1.851),(.124,-.96,1.763)],.02,chrome)
box(.112,-.961,1.747,.11,.057,.074,cream,.015)
box(0,-1.132,1.694,1.082,.03,.59,glass,.014)
# Song slips, small print, illuminated alphabet keys
box(0,-.813,1.206,1.478,.71,.38,wood,.045)
for z in (1.027,1.393):
    box(0,-.823,z,1.52,.72,.043,chrome,.018)
for i in range(-2,3):
    for j in range(3):
        x,z = i*.267,1.205+j*.064
        box(x,-1.177,z,.253,.022,.056,cream)
        box(x-.104,-1.194,z,.027,.014,.045,red)
        for h in (-.01,.01):
            box(x,-1.192,z+h,.116+.019*((i+j)%4),.008,.005,black,0)
for i in range(-8,9):
    box(i*.077,-1.19,1.104,.065,.116,.087,cream if i%5 else red,.013)
    disk(i*.077,-1.253,1.105,.011,.009,black)

def aim(o,at):
    o.rotation_euler = (Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
for loc,size,h,power,c in [((-3,-4,5),2.1,3,420,(1,.8,.59)),((3,-2,3),.72,4,270,(.65,.84,1)),((0,2,4.4),3,2,430,(1,.62,.31)),((-.3,-4,.4),2,.28,58,(1,.74,.48))]:
    b.ops.object.light_add(type='AREA',location=loc)
    l = b.context.object
    aim(l,(0,0,1.25))
    l.data.shape,l.data.size,l.data.size_y,l.data.energy,l.data.color = 'RECTANGLE',size,h,power,c
b.ops.object.camera_add(location=(3.1,-8.4,3.37) if beauty else (0,-9,1.35))
cam = scene.camera = b.context.object
aim(cam,(0,-.1,1.3 if beauty else 1.35))
if beauty:
    cam.data.lens = 81
    box(0,0,-.06,100,100,.12,finish('Studio',(.026,.054,.048),.025,.5))
    b.ops.wm.save_as_mainfile(filepath=str(out/'Jukebox.blend'),compress=True)
else:
    cam.data.type,cam.data.ortho_scale = 'ORTHO',2.70
scene.render.filepath = str(out/('beauty.png' if beauty else 'jukebox.png'))
b.ops.render.render(write_still=True)
