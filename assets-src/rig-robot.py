import bpy, sys, math
from mathutils import Vector
from mathutils.geometry import intersect_point_line
src, dst = sys.argv[sys.argv.index("--")+1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
mesh=[o for o in bpy.data.objects if o.type=='MESH'][0]
mw=mesh.matrix_world.copy(); mesh.parent=None; mesh.matrix_world=mw
for o in list(bpy.data.objects):
    if o.type=='EMPTY': bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active=mesh; mesh.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)

J={ # name: (head, tail, parent)
 "hips":((0,0,-0.45),(0,0,-0.2),None),
 "spine":((0,0,-0.2),(0,0,0.05),"hips"),
 "chest":((0,0,0.05),(0,0,0.19),"spine"),
 "neck":((0,0,0.19),(0,0,0.25),"chest"),
 "head":((0,0,0.25),(0,0,0.5),"neck"),
}
for s,n in ((1,"L"),(-1,"R")):
    J["upperArm."+n]=((s*0.19,0.03,0.12),(s*0.29,0.06,-0.1),"chest")
    J["forearm."+n]=((s*0.29,0.06,-0.1),(s*0.29,-0.03,-0.28),"upperArm."+n)
    J["hand."+n]=((s*0.29,-0.03,-0.28),(s*0.29,-0.1,-0.45),"forearm."+n)
arm=bpy.data.armatures.new("rig"); ao=bpy.data.objects.new("rig",arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
for k,(h,t,p) in J.items():
    b=arm.edit_bones.new(k); b.head=h; b.tail=t; b.roll=0
for k,(h,t,p) in J.items():
    if p: arm.edit_bones[k].parent=arm.edit_bones[p]; arm.edit_bones[k].use_connect=False
bpy.ops.object.mode_set(mode='OBJECT')

# custom distance weights with region gating
for k in J: mesh.vertex_groups.new(name=k)
def segd(p,h,t):
    h=Vector(h); t=Vector(t); c,f=intersect_point_line(p,h,t); f=max(0,min(1,f)); return (p-(h+(t-h)*f)).length
def TH(z):
    return 0.15 if z>=0.02 else (0.175 if z>-0.12 else (0.192 if z>-0.38 else 0.2))
TORSO=["hips","spine","chest","neck","head"]
for v in mesh.data.vertices:
    p=v.co; ax=abs(p.x); side="L" if p.x>0 else "R"
    armish = p.z<0.16 and ax>TH(p.z)
    cand = ["upperArm."+side,"forearm."+side,"hand."+side] if armish else TORSO
    if armish and p.z>0.04: cand=cand+["chest"]
    d=[(segd(p,*J[c][:2]),c) for c in cand]; d.sort()
    w=[(math.exp(-dd/0.03),c) for dd,c in d[:2]]; s=sum(x for x,_ in w)
    for x,c in w: mesh.vertex_groups[c].add([v.index],x/s,'REPLACE')
# cut faces that bridge arm/hand and torso below the shoulder
import bmesh
def armish(p):
    return p.z<0.16 and abs(p.x)>TH(p.z)
bm=bmesh.new(); bm.from_mesh(mesh.data)
bad=[f for f in bm.faces if len({armish(v.co) for v in f.verts})>1 and min(v.co.z for v in f.verts)<0.03]
bmesh.ops.delete(bm,geom=bad,context='FACES'); bm.to_mesh(mesh.data); bm.free()
print("CUT",len(bad))
mod=mesh.modifiers.new("arm",'ARMATURE'); mod.object=ao; mesh.parent=ao
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',use_selection=True,export_skins=True,export_animations=False,export_yup=True,export_image_format='WEBP',export_image_quality=82,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=12)
print("RIGGED OK",len(mesh.data.vertices))
