"""Extract the CC0 MakeHuman head and hand into small, project-native mesh assets.

Usage: python3 scripts/build-person-anatomy.py /path/to/base.obj /path/to/caucasian-male-young.target
Source URLs and license are recorded alongside the generated assets.
"""
import json
import math
import sys
from pathlib import Path
from collections import defaultdict

vertices, groups, group = [], defaultdict(list), ''
for line in Path(sys.argv[1]).read_text().splitlines():
    parts = line.split()
    if not parts:
        continue
    if parts[0] == 'v':
        vertices.append(list(map(float, parts[1:4])))
    elif parts[0] == 'g':
        group = parts[1]
    elif parts[0] == 'f':
        groups[group].append([int(part.split('/')[0]) - 1 for part in parts[1:]])
for line in Path(sys.argv[2]).read_text().splitlines():
    if not line or line.startswith('#'):
        continue
    parts = line.split()
    index = int(parts[0])
    vertices[index] = [a + float(b) for a, b in zip(vertices[index], parts[1:4])]

def joint(name):
    indices = set(i for face in groups['joint-' + name] for i in face)
    return [sum(vertices[i][axis] for i in indices) / len(indices) for axis in range(3)]

def sub(a, b): return [x-y for x,y in zip(a,b)]
def dot(a, b): return sum(x*y for x,y in zip(a,b))
def unit(a): return [x / math.sqrt(dot(a,a)) for x in a]
def cross(a, b): return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

def export(name, faces, transform):
    indices = sorted(set(i for face in faces for i in face))
    lookup = {old: new for new, old in enumerate(indices)}
    positions = [round(x, 6) for i in indices for x in transform(vertices[i])]
    triangles = []
    for face in faces:
        for j in range(1, len(face)-1):
            triangles.extend([lookup[face[0]],lookup[face[j]],lookup[face[j+1]]])
    data = {'positions':positions,'indices':triangles}
    output = Path(__file__).resolve().parents[1] / 'src/assets/scale-person' / (name+'.json')
    output.write_text(json.dumps(data,separators=(',',':'))+'\n')
    print(name, len(indices), 'vertices', len(triangles)//3, 'triangles', output.stat().st_size, 'bytes')
    print('bounds',[(min(positions[axis::3]),max(positions[axis::3])) for axis in range(3)])

# Retain the sculpted neck, jaw, lips, eyelids, ears and skull as one surface.
head_faces = [face for face in groups['body'] if all(vertices[i][1] > 6.55 for i in face)]
head_top = max(vertices[i][1] for face in head_faces for i in face)
head_transform = lambda v: [v[0]*0.1, (v[1]-head_top)*0.1+1.733, (v[2]-0.47)*0.1-0.012]
export('head',head_faces,head_transform)
for name in ['l-eye','r-eye','l-eye-target','r-eye-target']:
    print(name,head_transform(joint(name)))

wrist = joint('l-hand')
along = unit(sub(joint('l-finger-3-1'), wrist))
across = unit(sub(joint('l-finger-2-1'),joint('l-finger-5-1')))
across = unit(sub(across,[x*dot(across,along) for x in along]))
normal = unit(cross(across,along))
hand_transform = lambda v: [dot(sub(v,wrist),axis)*0.085*sign for axis,sign in [(across,-1),(along,1),(normal,-1)]]
hand_faces = [face for face in groups['body'] if all(vertices[i][0]>4.5 and dot(sub(vertices[i],wrist),along)>-0.1 for i in face)]
export('hand',hand_faces,hand_transform)
