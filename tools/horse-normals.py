"""Bake reference-view normals, not a UV normal texture.
Usage: python tools/horse-normals.py MESH_JS NORMAL_VIEW_JPG COLOR_VIEW_JPG
The images are private reference inputs, never part of the runtime.
"""
import sys,json,math
from PIL import Image
from statistics import median
mfile,nfile,cfile=sys.argv[1:]
src=open(mfile).read()
prefix,rest=src.split('const data=',1)
data,suffix=rest.split(';if(typeof module',1)
D=json.loads(data)
N=Image.open(nfile).convert('RGB')
C=Image.open(cfile).convert('RGB')
if N.size!=(2048,1152) or N.size!=C.size:raise ValueError('guide coordinates need 2048 x 1152')
def norm(v):
 l=math.sqrt(sum(x*x for x in v))
 return tuple(x/l for x in v) if l>1e-7 else (0,0,0)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def read(px,py):
 x,y=round(px),round(py)
 if not (3<x<2045 and 3<y<1149):return None
 # Chestnut pixels only: don't bake background, mane, markings or hooves.
 r,g,b=C.getpixel((x,y))
 if r-g<9 or g-b<5 or r<55:return None
 raw=[median(N.getpixel((x+i,y+j))[k] for i in range(-1,2) for j in range(-1,2)) for k in range(3)]
 n=tuple(v/127.5-1 for v in raw)
 if not .72<math.sqrt(dot(n,n))<1.30:return None
 return norm(n)
for name,m in D.items():
 out=[];hits=0
 for f in m['f']:
  a,b,c=[m['v'][k] for k in f];ge=norm(cross(sub(b,a),sub(c,a)))
  x,y,z=[(a[k]+b[k]+c[k])/3 for k in range(3)]
  candidates=[]
  # Side view: red points to screen right (world -Z), blue toward camera (+/-X).
  if abs(ge[0])>.26:
   s=read(780-z*275,940-y*275)
   if s:
    q=(math.copysign(abs(s[2]),x),s[1],-s[0])
    if dot(q,ge)>.56:candidates.append((q,abs(ge[0])))
  # Front view: reference plane is X/Y, view normal is +Z.
  # Only the forward-facing front of head/chest, not occluded rear limbs.
  if ge[2]>.38 and z>.35:
   s=read(195+x*275,940-y*275)
   if s and dot(s,ge)>.60:candidates.append((s,ge[2]))
  if not candidates:out.append(None);continue
  v=norm(tuple(sum(q[k]*w for q,w in candidates) for k in range(3)))
  # Retain geometrically plausible orientation; never replace the silhouette.
  out.append([round(e,4) for e in v]);hits+=1
 m['n']=out
 print(name,hits,'/',len(out),'facets')
open(mfile,'w').write(prefix+'const data='+json.dumps(D,separators=(',',':'))+';if(typeof module'+suffix)
