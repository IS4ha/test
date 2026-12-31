"""Renders the 3D film shots with Blender (pip install bpy). Everything here is made from scratch.

N=72 SPP=18 PCT=80 python drive.py <bonnet|wheel|road> <full|1,2,3> <output folder>
"""
import bpy, sys, math, os, time
from mathutils import Vector
shot, mode, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
FPS=24; N=int(os.environ.get('N',108))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles
c.samples=int(os.environ.get('SPP',40)); c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.diffuse_bounces=2; c.glossy_bounces=4; c.sample_clamp_indirect=4; c.use_adaptive_sampling=True
sc.render.resolution_x=1280; sc.render.resolution_y=720; sc.render.resolution_percentage=int(os.environ.get('PCT',100)); sc.render.fps=FPS
sc.render.use_persistent_data=True; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1); w.node_tree.nodes['Background'].inputs[1].default_value=0
def mat(n,base,metal=0,rough=.4,coat=0,emit=None,es=0,bump=None):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; I=b.inputs
    I['Base Color'].default_value=(*base,1); I['Metallic'].default_value=metal; I['Roughness'].default_value=rough; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.03
    if emit: I['Emission Color'].default_value=(*emit,1); I['Emission Strength'].default_value=es
    if bump:
        t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=bump[0]; t.inputs['Detail'].default_value=8
        bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump[1]; bp.inputs['Distance'].default_value=.02
        co=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'],t.inputs['Vector']); nt.links.new(t.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],I['Normal'])
    return m
def obj(name,verts,faces,m,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    return o
def area(loc,rot,sx,sy,power,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=rot; sc.collection.objects.link(o); return o
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
def look(p,t): cam.location=p; cam.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
def key(o,path,f,v,i=-1):
    setattr(o,path,v) if i<0 else getattr(o,path).__setitem__(i,v)
    o.keyframe_insert(path,index=i,frame=f)
def linear():
    for a in bpy.data.actions:
        try: cs=a.fcurves
        except Exception: cs=[fc for l in a.layers for s in l.strips for cb in s.channelbags for fc in cb.fcurves]
        for fc in cs:
            for k in fc.keyframe_points: k.interpolation='LINEAR'
def box(name,cx,cy,cz,sx,sy,sz,m):
    v=[(cx+a*sx/2,cy+b*sy/2,cz+d*sz/2) for a in(-1,1) for b in(-1,1) for d in(-1,1)]
    return obj(name,v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,False)

if shot in('road','bonnet'):
    # A wet tunnel road. Everything repeats every 8 m, so the shot joins up with itself.
    wet=mat('wet',(.012,.012,.013),0,.13,.6,bump=(3,.28)); wall=mat('wall',(.035,.034,.033),0,.32,.5,bump=(1.2,.25))
    L=170; R=5.2
    obj('floor',[(-7,-10,0),(7,-10,0),(7,L,0),(-7,L,0)],[(0,1,2,3)],wet)
    seg=40; vs=[];fs=[]
    for y in(-10,L):
        for i in range(seg+1):
            a=math.pi*i/seg; vs.append((math.cos(a)*R*1.25,y,math.sin(a)*R+.1))
    for i in range(seg): fs.append((i,i+1,i+seg+2,i+seg+1))
    obj('tunnel',vs,fs,wall)
    warm=mat('warm',(0,0,0),emit=(1,.62,.3),es=26); cool=mat('cool',(0,0,0),emit=(1,.93,.84),es=30); line=mat('line',(.55,.52,.46),0,.35)
    for k in range(-1,21):
        y=k*8
        for s in(-1,1): box('l',s*4.6,y,3.35,.1,5.2,.16,warm)
        # slim ring of light
        vs=[];fs=[]
        for d in(0,.09):
            for i in range(seg+1):
                a=math.pi*i/seg; vs.append((math.cos(a)*R*1.22,y+4+d,math.sin(a)*R*.975+.1))
        for i in range(seg): fs.append((i,i+1,i+seg+2,i+seg+1))
        if k%2==0: obj('ring',vs,fs,cool)
        box('dash',0,y,.004,.12,3.2,.004,line)
    for s in(-1,1): box('edge',s*3.6,80,.004,.1,190,.004,line)
    cam.data.lens=24; cam.data.dof.use_dof=False
    if shot=='road': look((.9,0,.82),(.1,30,1.35))
    else:
        paint=mat('paint',(.004,.0045,.006),.3,.12,1); nx,ny=200,140; vs=[];fs=[]
        for j in range(ny+1):
            t=j/ny
            for i in range(nx+1):
                u=-1+2*i/nx; hw=.93-.16*t**2.2
                z=.93-.10*t-.30*max(0,t-.62)**1.7*3.2-.16*abs(u)**3.2
                for cc in(.46,):   # two raised lines running to the nose
                    d=(abs(u)-(cc-.12*t))/.05; z+=.022*(1/(1+math.exp(-d*2.2)))*(1-t*.5)*(1 if abs(u)<.97 else 0)
                z-=.02*math.exp(-(u/.3)**2)*(1-t)
                vs.append((u*hw,.75+1.5*t,z))
        for j in range(ny):
            for i in range(nx): p=j*(nx+1)+i; fs.append((p,p+1,p+nx+2,p+nx+1))
        bon=obj('bonnet',vs,fs,paint)
        look((.0,0,1.44),(0,30,-3.4)); key(bon,'location',1,0,1); key(bon,'location',N+1,N*.42,1)
    key(cam,'location',1,0,1); key(cam,'location',N+1,N*.42,1); linear()
    sc.render.use_motion_blur=True; sc.render.motion_blur_shutter=.6
elif shot=='wheel':
    alloy=mat('alloy',(.05,.05,.053),.95,.24,.5); lip=mat('lip',(.5,.5,.5),1,.13); rub=mat('rubber',(.012,.012,.012),0,.62,bump=(60,.15)); disc=mat('disc',(.35,.34,.33),1,.3); gold=mat('gold',(.30,.19,.08),.9,.28,.8); dark=mat('dark',(.004,.004,.004),0,.7); paint=mat('paint',(.006,.0065,.008),.35,.2,1)
    def lathe(pts,m,seg=160):
        vs=[];fs=[];n=len(pts)
        for i in range(seg):
            a=2*math.pi*i/seg
            for r,y in pts: vs.append((r*math.cos(a),y,r*math.sin(a)))
        for i in range(seg):
            for j in range(n-1): p=i*n+j;q=((i+1)%seg)*n+j; fs.append((p,p+1,q+1,q))
        return obj('lathe',vs,fs,m)
    lathe([(.80,-.10),(.815,-.145),(.845,-.165),(.90,-.172),(.95,-.16),(.985,-.125),(1.0,-.07),(1.0,.3)],rub)
    for r in(.87,.93): lathe([(r,-.1705),(r+.004,-.178),(r+.008,-.1705)],rub)
    rim=lathe([(.70,.2),(.72,-.04),(.745,-.10),(.765,-.135),(.785,-.142),(.803,-.135),(.808,-.10)],lip)
    back=lathe([(0,.16),(.74,.16)],dark); lathe([(.2,.05),(.585,.05),(.59,.075),(.585,.1)],disc)
    parts=[rim]
    n=10
    for k in range(n):
        for s in(-1,1):   # split spokes
            vs=[]; prof=[(.10,-.085,.034),(.25,-.115,.030),(.42,-.118,.024),(.58,-.112,.022),(.74,-.104,.027)]
            for r,y,h in prof:
                off=s*(.018+.062*((r-.10)/.64)**1.15)
                a=2*math.pi*k/n
                for t,dy in((-h,.045),(-h*.72,0),(h*.72,0),(h,.045)):
                    px,pz=r,off+t; vs.append((px*math.cos(a)-pz*math.sin(a),y+dy,px*math.sin(a)+pz*math.cos(a)))
            fs=[(q*4+t,q*4+t+1,q*4+t+5,q*4+t+4) for q in range(4) for t in range(3)]
            o=obj('sp',vs,fs,alloy,False); bv=o.modifiers.new('b','BEVEL'); bv.width=.005; bv.segments=3; parts.append(o)
    parts.append(lathe([(0,-.135),(.055,-.135),(.068,-.128),(.072,-.10),(.13,-.082),(.145,-.05)],alloy))
    for k in range(5):
        a=2*math.pi*(k+.5)/5; me=bpy.ops.mesh.primitive_cylinder_add(radius=.013,depth=.03,location=(.1*math.cos(a),-.095,.1*math.sin(a)),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.data.materials.append(lip); parts.append(o)
    # caliper stays still
    vs=[];fs=[];m=18
    for i in range(m+1):
        a=math.radians(158+42*i/m)
        for r,y in((.45,-.005),(.61,-.005),(.61,-.03),(.595,-.045),(.465,-.045),(.45,-.03)): vs.append((r*math.cos(a),y,r*math.sin(a)))
    for i in range(m):
        for j in range(6): p=i*6+j;q=i*6+(j+1)%6; fs.append((p,q,q+6,p+6))
    fs+= [tuple(range(6)),tuple(range(m*6,m*6+6))]
    obj('cal',vs,fs,gold,False)
    e=bpy.data.objects.new('hub',None); sc.collection.objects.link(e)
    for o in parts: o.parent=e
    # arch and a glossy floor
    vs=[];fs=[];m=80;prof=[(1.09,.25),(1.09,-.17),(1.10,-.20),(1.13,-.21),(1.25,-.20),(1.7,-.12),(2.6,.05)]
    for i in range(m+1):
        a=math.radians(-20+220*i/m)
        for r,y in prof: vs.append((r*math.cos(a),y,r*math.sin(a)))
    for i in range(m):
        for j in range(len(prof)-1): p=i*len(prof)+j; fs.append((p,p+1,p+len(prof)+1,p+len(prof)))
    obj('arch',vs,fs,paint)
    obj('floor',[(-9,-9,-1),(9,-9,-1),(9,4,-1),(-9,4,-1)],[(0,1,2,3)],mat('fl',(.008,.008,.009),0,.16,.5,bump=(6,.1)))
    look((-1.75,-2.75,-.12),(-.12,0,.02)); cam.data.lens=50; cam.data.dof.use_dof=True; cam.data.dof.focus_distance=3.1; cam.data.dof.aperture_fstop=2.8
    a=area((-3.5,-2.6,2.2),(math.radians(50),0,0),.45,2.4,150,(1,.97,.92)); area((2.6,-1.6,1.2),(math.radians(70),0,math.radians(55)),.25,2.2,55,(1,.74,.45)); area((-2.8,-1.2,.2),(math.radians(85),0,math.radians(-60)),.12,2,26); area((0,-2.2,2.6),(math.radians(40),0,0),3,.1,30)
    key(a,'location',1,-4.0,0); key(a,'location',N,2.6,0)
    key(e,'rotation_euler',1,0,1); key(e,'rotation_euler',N,-math.radians(150),1)
    key(cam,'location',1,-1.85,0); key(cam,'location',N,-1.5,0); linear()
    sc.render.use_motion_blur=True; sc.render.motion_blur_shutter=.4
sc.render.image_settings.file_format='PNG'
fr=range(1,N+1) if mode=='full' else [int(x) for x in mode.split(',')]
os.makedirs(f'{OUT}/{shot}',exist_ok=True)
for f in fr:
    p=f'{OUT}/{shot}/{f:04d}.png'
    if mode=='full' and os.path.exists(p): continue
    t=time.time(); sc.frame_set(f); sc.render.filepath=p if mode=='full' else f'{OUT}/t-{shot}-{f}.png'; bpy.ops.render.render(write_still=True); print('T',shot,f,round(time.time()-t,1),flush=True)
