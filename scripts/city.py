"""python scripts/city.py footprints.gz > city.json (Shapely 2)"""
import json,sys,gzip,subprocess
from shapely.geometry import shape,LineString,Polygon,box
from shapely import union_all,prepare
def local(p):return [round((p[0]-83)*100650,1),round((25.3-p[1])*110780,1)]
width={'primary':9,'secondary':7,'tertiary':6,'minor':4,'path':2,'service':3,'track':3}
roads=[]; water=[]
bounds=box(0,-1900,2150,1400)
for f in json.loads(subprocess.check_output(['node','scripts/roads.js'])):
 g=shape(f['geometry'])
 for item in getattr(g,'geoms',[g]):
  c=f['properties']['class']
  if item.geom_type=='Polygon':
   water.append(Polygon(list(map(local,item.exterior.coords))).buffer(0))
  elif c in width:
   line=LineString(list(map(local,item.coords))).intersection(bounds)
   for l in getattr(line,'geoms',[line]):
    if not l.is_empty and l.geom_type=='LineString': roads.append((width[c],list(l.coords)))
river=max(union_all(water).geoms,key=lambda p:p.area)
print(river.bounds,file=sys.stderr)
shore=[]
for z in range(-1900,1401,5):
 l=river.intersection(LineString([(0,z),(4000,z)]))
 if not l.is_empty:shore.append([round(l.bounds[0],1),z])
print(shore[::50],file=sys.stderr)
print(len(roads),file=sys.stderr)
streets=union_all([LineString(p).buffer(w/2+.25,quad_segs=2) for w,p in roads])
prepare(streets)
buildings=[]
for raw in gzip.open(sys.argv[1]):
 if b'25.3' not in raw and b'25.2' not in raw:continue
 f=json.loads(raw)
 ring=f['geometry']['coordinates'][0]
 x,z=local(ring[0])
 if not (5<x<2145 and -1890<z<1390 and x<shore[round((z+1900)/5)][0]):continue
 p=Polygon(list(map(local,ring))).buffer(0)
 if streets.intersects(p):p=p.difference(streets)
 for b in getattr(p,'geoms',[p]):
  if b.area<15:continue
  pts=[[round(x,1),round(z,1)] for x,z in b.simplify(.35).exterior.coords[:-1]]
  if all(x<shore[min(len(shore)-1,max(0,round((z+1900)/5)))][0]-16 for x,z in pts):buildings.append(pts)
print(len(buildings),file=sys.stderr)
json.dump(dict(shore=shore,roads=roads,buildings=buildings),sys.stdout,separators=(',',':'))
