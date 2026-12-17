"""Convert pinned, unmodified Menagerie sources to a compact browser bundle.
Run from repository root with python scripts/pack-arm.py <path-to-franka_emika_panda>.
Needs numpy and scipy. No network or external compiler at runtime.
"""
from pathlib import Path
from xml.etree import ElementTree as ET
import sys, struct, json, functools, shutil
import numpy as np
from scipy.spatial import ConvexHull
source = Path(sys.argv[1])
assets = source/'assets' if (source/'assets').exists() else source
out = Path('src/assets')
out.mkdir(exist_ok=True, parents=True)
Path('public/licenses').mkdir(parents=True,exist_ok=True)
shutil.copyfile(source/'LICENSE', 'public/licenses/panda.txt')
m = ET.parse(source/'panda.xml').getroot()
palette=['white','off_white','black','green','light_blue']

@functools.lru_cache(None)
def obj(name):
    points, normals, faces = [],[],[]
    for line in (assets/(name+'.obj')).read_text().splitlines():
        if line.startswith('v '): points.append(list(map(float,line.split()[1:4])))
        elif line.startswith('vn '): normals.append(list(map(float,line.split()[1:4])))
        elif line.startswith('f '):
            face = [i.split('/') for i in line.split()[1:]]
            for j in range(1,len(face)-1):
                faces += [face[0],face[j],face[j+1]]
    return np.array(points), np.array(normals), faces

def hull(path):
    if path.endswith('.obj'):
        p=obj(path[:-4])[0]
    else:
        dt=np.dtype([('n','<3f'),('v','<9f'),('a','<u2')])
        p=np.fromfile(assets/path,dtype=dt,offset=84)['v'].reshape(-1,3)
    p=np.unique(np.round(p.astype(float),6),axis=0)
    return ' '.join(f'{i:g}' for i in p[ConvexHull(p).vertices].flat)

# Int16 body-local XYZ (20 micrometre units), signed byte normals and palette index.
parts={}
data=bytearray()
for body in m.findall('.//worldbody//body'):
    vertices,clusters,indices=[],{},[]
    for geom in body.findall("geom[@class='visual']"):
        coords,norms,faces=obj(geom.get('mesh'))
        col=palette.index(geom.get('material'))
        p=np.rint(coords*50000).astype(int)
        assert (abs(p)<32768).all()
        n=np.rint(np.clip(norms,-1,1)*127).astype(int)
        for tri in range(0,len(faces),3):
            face=faces[tri:tri+3]
            if len(face[0])<3 or not face[0][-1]:
                a,b,c=[coords[int(i[0])-1] for i in face]
                normal=np.cross(b-a,c-a)
                fallback=np.rint(127*normal/max(1e-10,np.linalg.norm(normal))).astype(int)
            for v in face:
                normal=n[int(v[-1])-1] if len(v)>=3 and v[-1] else fallback
                # Weld smooth seams, never across a colour change or a hard edge.
                xyz=tuple(p[int(v[0])-1])
                bucket=clusters.setdefault((xyz,col),[])
                for idx in bucket:
                    if np.dot(vertices[idx][2],normal)>0.92*127*127:
                        vertices[idx][3]+=normal
                        break
                else:
                    idx=len(vertices)
                    bucket.append(idx)
                    vertices.append([xyz,col,normal,normal.copy()])
                indices.append(idx)
        body.remove(geom)
    if vertices:
        parts[body.get('name')]=[len(data),len(vertices),len(indices)]
        for xyz,col,_,vector in vertices:
            normal=np.rint(vector*127/max(np.linalg.norm(vector),1)).astype(int)
            data.extend(struct.pack('<hhhbbbB',*xyz,*normal,col))
        data.extend(np.array(indices,dtype='<u2' if len(vertices)<65536 else '<u4').tobytes())
        while len(data)%4:data.append(0)
(out/'panda.bin').write_bytes(data)
print('Panda mesh',len(data),'bytes',sum(v[2] for v in parts.values())//3,'triangles')
A=m.find('asset')
used = {g.get('mesh') for g in m.findall('.//geom') if g.get('mesh')}
for item in list(A):
    name=item.get('name',Path(item.get('file','')).stem)
    if name in used:
        vertices=hull(item.get('file'))
        item.attrib={'name':name,'vertex':vertices}
    else:A.remove(item)
m.remove(m.find('keyframe'))
m.find('compiler').attrib.pop('meshdir')
m.find('option').attrib.update(timestep='0.002',cone='elliptic',impratio='5',iterations='35',tolerance='1e-9')
for b in m.findall('.//worldbody//body'):
    b.set('gravcomp','1')
    if b.get('name')=='hand':
        ET.SubElement(b,'site',name='tcp',pos='0 0 0.103',size='.001')
    if 'finger' in b.get('name'):
        for g in list(b.findall('geom')):
            if 'pad' in g.get('class',''):b.remove(g)
        ET.SubElement(b,'geom',type='box',name=b.get('name')+'_pad',size='.009 .004 .009', pos='0 .004 .0445',friction='1.1 .002 .0002',condim='4',solref='.005 1',solimp='.9 .98 .002')
for d in m.findall(".//default[@class='collision']/default"):
    m.find(".//default[@class='collision']").remove(d)
# A force-limited jaw servo acts through the original split tendon. Position is measured in m.
m.find('.//actuator/general[@name="actuator8"]').attrib.update(gainprm='550 0 0',biasprm='0 -550 -9',ctrlrange='0 .04',forcerange='-12 12')
ET.indent(m)
(out/'panda.json').write_text(json.dumps({'meshes':parts,'xml':ET.tostring(m, encoding='unicode')},indent=2)+'\n')
