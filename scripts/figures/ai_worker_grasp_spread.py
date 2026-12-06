"""Show translation and rotation variation separately, with schematic bottle scale.
All targets are relative to their own mean; bottle placement is not registered.
Rotation panels share a single target and the mean rotation maps to identity.
"""
from pathlib import Path
from io import BytesIO
import json
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
d=json.loads((ROOT/'assets/data/ai-worker-grasp-consistency-example.json').read_text())
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':11})
v=np.array([1.,-1.5,.65]);v/=np.linalg.norm(v)
right=np.cross([0,0,1],v);right/=np.linalg.norm(right);up=np.cross(v,right)
def proj(p):return np.asarray(p)@np.stack([right,up],axis=1)
blue,red,gray='#2563b0','#c44f42','#b5bdc9'
fig,axes=plt.subplots(2,2,figsize=(11,8.6),layout='constrained',facecolor='white')
for row,e in enumerate(d['examples']):
 poses=e['poses']['graspnet'];xyz=np.array([[r['pose']['position'][k] for k in 'xyz'] for r in poses])*1000
 xyz-=xyz.mean(0)
 rot=Rotation.from_quat([[r['pose']['orientation'][k] for k in 'xyzw'] for r in poses]);rot=rot.mean().inv()*rot
 dist=np.linalg.norm(xyz[:,None]-xyz[None,:],axis=2);ii,jj=np.unravel_index(np.argmax(dist),dist.shape)
 angles=np.array([[(rot[i].inv()*rot[j]).magnitude() for j in range(len(rot))] for i in range(len(rot))]);ri,rj=np.unravel_index(np.argmax(angles),angles.shape)
 for col,ax in enumerate(axes[row]):
  # Bottle cross section: scale only, centered at mean target for comparison.
  theta=np.linspace(0,2*np.pi,100)
  ring=proj(np.c_[34*np.cos(theta),34*np.sin(theta),np.zeros_like(theta)])
  ax.add_patch(Polygon(ring,fc='#f0f3f5',ec='#99a5b5',lw=1))
  ax.set(xlim=(-100,100),ylim=(-68,75),aspect='equal');ax.axis('off')
  ax.plot([-34,34],[-54,-54],color='#596579',lw=1.5)
  ax.plot([-34,-34],[-57,-51],color='#596579');ax.plot([34,34],[-57,-51],color='#596579')
  ax.text(0,-64,'Bottle diameter: 68 mm',ha='center',fontsize=10,color='#596579')
  if row==0:ax.text(.5,1.10,['Target position','Gripper orientation'][col],transform=ax.transAxes,ha='center',fontsize=16)
  ax.text(.02,1.01,f"{e['mark']} · {e['position']} · 10 trials",transform=ax.transAxes,fontsize=11,color='#596579')
  if col==0:
   p=proj(xyz)
   ax.scatter(*p.T,s=36,c=gray,zorder=3)
   for index,color in [(ii,blue),(jj,red)]:ax.scatter(*p[index],s=60,c=color,zorder=5,edgecolors='white')
   ax.plot(*p[[ii,jj]].T,color='#596579',lw=1.2,zorder=4)
   ax.scatter(0,0,marker='+',s=65,color='#253247',zorder=6)
   ax.text(0,57,f'Max 3D distance: {dist[ii,jj]:.1f} mm',ha='center',fontsize=13)
   ax.text(0,42,'Each dot = one target position',ha='center',fontsize=10,color='#596579')
  else:
   # Fixed origin isolates orientation; U-shaped jaws + approach stem.
   jaw=np.array([[30,45,0],[-30,45,0],[-30,-45,0],[30,-45,0]])
   stem=np.array([[-30,0,0],[-85,0,0]])
   for i in [i for i in range(len(rot)) if i not in [ri,rj]]+[ri,rj]:
    color=blue if i==ri else red if i==rj else gray
    for geometry in [jaw,stem]:
     points=proj(rot[i].apply(geometry));ax.plot(*points.T,color=color,lw=2 if i in [ri,rj] else 1,alpha=1 if i in [ri,rj] else .28)
   ax.scatter(0,0,marker='+',s=65,color='#253247',zorder=6)
   ax.text(0,57,f'Max 3D rotation: {np.degrees(angles[ri,rj]):.1f}°',ha='center',fontsize=13)
   ax.text(0,42,'Same target position for all grippers',ha='center',fontsize=10,color='#596579')
buffer=BytesIO();fig.savefig(buffer,format='png',dpi=160,facecolor='white')
Image.open(buffer).save(ROOT/'assets/images/ai-worker-grasp-spread.webp','WEBP',quality=95)
fig.savefig('/tmp/ai-worker-grasp-spread.png',dpi=130)
