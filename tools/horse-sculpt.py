import bpy,bmesh,json,math,sys,collections
from mathutils import Vector
from mathutils.bvhtree import BVHTree
# blender -b --python tools/horse-sculpt.py -- INPUT_JSON OUTPUT_JS
args=sys.argv[sys.argv.index('--')+1:]
if len(args)!=2:raise ValueError('esperado INPUT_JSON OUTPUT_JS')
D=json.load(open(args[0]));out={}
for name,parts in D.items():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    vertices=[];faces=[];by={}
    for o in parts:
        vs=[];fs=[]
        for f in o['faces']:
            fs.append(tuple(range(len(vs),len(vs)+len(f))));vs.extend([tuple(p) for p in f])
        # Mesh is welded prior to voxel union; original surface BVH retained for weight transfer.
        off=len(vertices);vertices.extend(vs);faces.extend([tuple(k+off for k in f) for f in fs])
        by.setdefault(o['part'],[]).append(BVHTree.FromPolygons([Vector(v) for v in vs],fs))
    mesh=bpy.data.meshes.new('Sculpt');mesh.from_pydata(vertices,[],faces);mesh.update()
    obj=bpy.data.objects.new('Sculpt',mesh);bpy.context.collection.objects.link(obj);obj.select_set(True);bpy.context.view_layer.objects.active=obj
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.0001);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
    # Voxel remesh welds intersections between chest, neck, jaw, rump and legs.
    mesh.remesh_voxel_size=.032 if name=='high' else .044
    mesh.use_remesh_preserve_volume=True
    bpy.ops.object.voxel_remesh()
    smooth=obj.modifiers.new('Refine anatomical seams','SMOOTH');smooth.factor=.52;smooth.iterations=3 if name=='high' else 2;bpy.ops.object.modifier_apply(modifier=smooth.name)
    # Sculpt half only. Decimate half, then mirror exactly with a welded sagittal seam.
    bm=bmesh.new();bm.from_mesh(obj.data)
    bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),dist=.0001,plane_co=(0,0,0),plane_no=(1,0,0),clear_inner=True,clear_outer=False)
    for v in bm.verts:
        if abs(v.co.x)<.0005:v.co.x=0
    bm.to_mesh(obj.data);bm.free()
    dec=obj.modifiers.new('Low-poly triangulation','DECIMATE');target=320 if name=='high' else 220;dec.ratio=min(1,target/max(1,len(obj.data.polygons)));dec.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=dec.name)
    # Force seam back to plane after simplification, then mirror.
    bm=bmesh.new();bm.from_mesh(obj.data)
    for v in bm.verts:
        if abs(v.co.x)<.001:v.co.x=0
    bm.to_mesh(obj.data);bm.free()
    mir=obj.modifiers.new('Exact bilateral mirror','MIRROR');mir.use_axis=(True,False,False);mir.use_mirror_merge=True;mir.merge_threshold=.001;bpy.ops.object.modifier_apply(modifier=mir.name)
    bm=bmesh.new();bm.from_mesh(obj.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.0005);bmesh.ops.triangulate(bm,faces=list(bm.faces));bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(obj.data);bm.free()
    mesh=obj.data;V=[tuple(round(float(x),5) for x in v.co) for v in mesh.vertices];F=[tuple(p.vertices) for p in mesh.polygons];W=[]
    for v in mesh.vertices:
        ds=[]
        for part,trees in by.items():
            distances=[]
            for tree in trees:
                hit=tree.find_nearest(v.co)
                if hit[0] is not None:distances.append(hit[3])
            if distances:ds.append((min(distances),part))
        ds.sort();d,a=ds[0];d2,b=ds[1]
        # Weight from two closest source surfaces; distant parts do not influence.
        u=0 if d2-d>.10 else max(0,min(.5,(d+.018)**2/((d+.018)**2+(d2+.018)**2)))
        W.append([a,b,round(u,4)])
    out[name]={'v':V,'f':F,'w':W}
    print('RESULT',name,len(V),len(F), 'bounds',list(obj.dimensions),flush=True)

for name,m in out.items():
    v=m['v'];f=[t for t in m['f'] if any(abs(v[i][0])>1e-8 for i in t)]
    used=sorted(set(i for t in f for i in t));r={a:b for b,a in enumerate(used)}
    m['v']=[v[i] for i in used];m['w']=[m['w'][i] for i in used];m['f']=[[r[i] for i in t] for t in f]
    E=collections.Counter(tuple(sorted((t[i],t[(i+1)%3]))) for t in m['f'] for i in range(3))
    assert set(E.values())=={2},'malla no cerrada'
    lookup={tuple(v):i for i,v in enumerate(m['v'])}
    def mirrorPart(i):return i+8 if 4<=i<12 else i-8 if 12<=i<20 else i
    for i,(x,y,z) in enumerate(m['v']):
        if x<0:
            a,b,u=m['w'][lookup[(-x,y,z)]];m['w'][i]=[mirrorPart(a),mirrorPart(b),u]
        if x==0:
            part=2 if z>1.05 else 1 if z>.56 and y>1.55 else 0;m['w'][i]=[part,part,0]
header="/* Malla equina original: unión de volumen, media escultura reflejada, triangulación y referencias de peso. Generada con tools/horse-sculpt.cjs y horse-sculpt.py. */\n(function(root){'use strict';const data="
footer=";if(typeof module==='object'&&module.exports)module.exports=data;root.FHMundoCaballoMalla=data;})(typeof globalThis!=='undefined'?globalThis:this);\n"
open(args[1],'w').write(header+json.dumps(out,separators=(',',':'))+footer)
