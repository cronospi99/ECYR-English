# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
import pickle,sys,numpy as np,bpy
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; res=pickle.load(open(sys.argv[1],'rb')); out=sys.argv[2]; cam=eval(sys.argv[3]); at=eval(sys.argv[4])
C=dict(robe=(.05,.075,.17),hood=(.05,.075,.17),wrap=(.5,.09,.04),head=(.2,.1,.05),belt=(.2,.08,.03),handL=(.25,.12,.06),handR=(.25,.12,.06),boot0=(.09,.045,.025),boot1=(.09,.045,.025))
for k,a in res.items():
    v,f=a[0],a[1]; m=bpy.data.meshes.new(k); m.from_pydata(v.tolist(),[],f.tolist()); m.polygons.foreach_set('use_smooth',[True]*len(f)); o=bpy.data.objects.new(k,m); sc.collection.objects.link(o); mt=bpy.data.materials.new(k); mt.use_nodes=True; b=mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*C.get(k,(.45,.27,.16)),1); b.inputs['Roughness'].default_value=.8; m.materials.append(mt)
import mathutils
l=bpy.data.lights.new('s','SUN'); l.energy=5; l.angle=.03; lo=bpy.data.objects.new('s',l); lo.rotation_euler=(1.0,.2,-.7); sc.collection.objects.link(lo); w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.42,.6,1)
c=bpy.data.cameras.new('c'); c.lens=60; co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); sc.camera=co; ims=[]
sc.render.engine='CYCLES'; sc.cycles.samples=12; sc.cycles.use_denoising=False; sc.render.resolution_x=520; sc.render.resolution_y=760
for i,p in enumerate(cam):
    co.location=p; co.rotation_euler=(mathutils.Vector(at)-mathutils.Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=f'/tmp/view_{i}.png'; bpy.ops.render.render(write_still=True); ims.append(f'/tmp/view_{i}.png')
from PIL import Image
a=[Image.open(x).convert('RGB') for x in ims]; im=Image.new('RGB',(sum(x.width for x in a),a[0].height)); x=0
for q in a: im.paste(q,(x,0)); x+=q.width
im.save(out,quality=88)
