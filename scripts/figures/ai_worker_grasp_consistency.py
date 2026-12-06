"""Compare all location summaries with two linked, equally scaled pose examples.

Position deviation = RMS distance from the mean target, in mm.
Orientation deviation = mean geodesic distance from the mean rotation, in degrees.
Only successful targets contribute; cells with fewer than two are missing.
A is nearest the GraspNet orientation median among locations shared by both
models. B has the largest orientation deviation in that set. Every successful
pose is drawn identically within a model. The 68 x 220 mm bottle is a schematic
reference centered at the local CenterPose mean target, not recovered contact
geometry. The gripper uses the same schematic dimensions in every panel.
"""
import json
from io import BytesIO
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import Normalize
from matplotlib.patches import Polygon, Rectangle, Patch
import numpy as np
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
STATS = json.loads((ROOT/'assets/data/ai-worker-grasp-consistency.json').read_text())
DATA = json.loads((ROOT/'assets/data/ai-worker-grasp-consistency-example.json').read_text())
GRID = json.loads((ROOT/'assets/data/ai-worker-grasp-success-grid.json').read_text())
MODELS = [('centerpose', 'CenterPose', '#c7662b'), ('graspnet', 'GraspNet', '#2563b0')]
LOOKUP = {m: {r['position']: r for r in STATS[m]} for m, _, _ in MODELS}
EXAMPLES = DATA['examples']
plt.rcParams.update({'font.size': 11, 'text.color': '#253247', 'axes.labelcolor': '#475569'})
fig = plt.figure(figsize=(12, 14), facecolor='white')
gs = fig.add_gridspec(4, 3, width_ratios=[1, 1, .045], height_ratios=[1, 1, 1.5, 1.5],
                      left=.12, right=.93, top=.95, bottom=.04, wspace=.15, hspace=.46)
cmap = plt.get_cmap('YlGnBu').copy()

for row, (key, unit, vmax) in enumerate([
        ('position_rms_mm', 'Position RMS (mm)', 11),
        ('orientation_mean_deg', 'Mean rotation deviation (deg)', 14)]):
    norm = Normalize(0, vmax)
    for col, (model, name, color) in enumerate(MODELS):
        ax = fig.add_subplot(gs[row, col])
        for i in range(5):
            for j in range(8):
                pos = f'p{i*8+j:02d}'
                record = LOOKUP[model].get(pos)
                value = record[key] if record else None
                ax.add_patch(Rectangle((j-.5, i-.5), 1, 1,
                    facecolor=cmap(norm(value)) if record else '#e3e5e8', edgecolor='white', lw=1.5))
                ax.text(j, i, f'{value:.1f}' if record else '—', ha='center', va='center',
                        fontsize=10, color='white' if value is not None and value>vmax*.6 else '#253247')
        for e in EXAMPLES:
            i,j = divmod(int(e['position'][1:]),8)
            ax.add_patch(Rectangle((j-.47,i-.47),.94,.94,fill=False,ec='#dd2476',lw=2.3))
            ax.text(j-.42,i-.38,e['mark'],color='#bd125f',fontsize=8,fontweight='bold',
                    ha='left',va='top',bbox=dict(fc='white',ec='none',pad=.2))
        ax.set(xlim=(-.5,7.5),ylim=(4.5,-.5),aspect='equal')
        ax.set_xticks(range(8),[str(i+1) for i in range(8)])
        ax.set_yticks(range(5),[str(i+1) for i in range(5)])
        ax.tick_params(length=0,labelsize=9)
        ax.set_xlabel('Column (robot left → right)',fontsize=9)
        if col==0: ax.set_ylabel('Row (far → near)',fontsize=9)
        for spine in ax.spines.values(): spine.set_visible(False)
        if row==0:
            b=ax.get_position();fig.text((b.x0+b.x1)/2,.975,name,ha='center',fontsize=17,color=color,fontweight='bold')
    cax=fig.add_subplot(gs[row,2])
    cb=fig.colorbar(plt.cm.ScalarMappable(norm=norm,cmap=cmap),cax=cax)
    cb.set_label(unit,fontsize=10);cb.outline.set_visible(False)

# An orthographic oblique view exposes approach tilt and jaw rotation together.
elev, azim = np.radians([22,-75])
v = np.array([np.cos(elev)*np.cos(azim),np.cos(elev)*np.sin(azim),np.sin(elev)])
right = np.cross([0,0,1],v);right /= np.linalg.norm(right)
up = np.cross(v,right)
def project(points):
    points=np.atleast_2d(points)
    return points @ np.stack([right,up],axis=1)

def pose_panel(ax, rows, center, color):
    theta=np.linspace(0,2*np.pi,80)
    rings=[np.c_[radius*np.cos(theta),radius*np.sin(theta),np.full_like(theta,z)]
           for radius,z in [(34,-110),(34,65),(14,90),(14,110)]]
    silhouette=project(np.concatenate(rings))
    ax.add_patch(Polygon(silhouette[ConvexHull(silhouette).vertices],fc='#eef2f5',ec='#a7b3c2',lw=1,zorder=0))
    for ring in [rings[0],rings[-1]]:
        xy=project(ring);ax.plot(*xy.T,color='#a7b3c2',lw=.7,zorder=0)
    for r in rows:
        pose=r['pose'];p=(np.array([pose['position'][k] for k in 'xyz'])-center)*1000
        rot=Rotation.from_quat([pose['orientation'][k] for k in 'xyzw'])*Rotation.from_euler('y',np.pi/2)
        a,y=rot.apply([1,0,0]),rot.apply([0,1,0])
        outline=np.array([p+a*35+y*45,p-a*35+y*45,p-a*35-y*45,p+a*35-y*45])
        ax.plot(*project(outline).T,color=color,lw=1.7,alpha=.32)
        ax.plot(*project([p-a*35,p-a*110]).T,color=color,lw=1.2,alpha=.32)
        ax.scatter(*project(p).T,s=15,color=color,alpha=.32,edgecolors='none',zorder=4)
    ax.set(xlim=(-135,90),ylim=(-125,125),aspect='equal')
    ax.axis('off')
    ax.plot([-110,-60],[-110,-110],color='#475569',lw=2)
    ax.text(-85,-103,'50 mm',ha='center',fontsize=9,color='#475569')

for row,e in enumerate(EXAMPLES,2):
    center=np.mean([[r['pose']['position'][k] for k in 'xyz'] for r in e['poses']['centerpose']],axis=0)
    for col,(model,name,color) in enumerate(MODELS):
        ax=fig.add_subplot(gs[row,col]);pose_panel(ax,e['poses'][model],center,color)
        stat=LOOKUP[model][e['position']]
        ax.text(.5,1.02,f'{name}  ·  {stat["n"]}/10 successful',transform=ax.transAxes,
                ha='center',fontsize=11,color=color)
    b=fig.add_subplot(gs[row,2]);b.axis('off')
    box=gs[row,0].get_position(fig)
    fig.text(.025,(box.y0+box.y1)/2,e['mark']+'\n'+e['position']+'\n'+('Near\nmedian' if row==2 else 'Maximum'),
             ha='left',va='center',fontsize=12,color='#bd125f',linespacing=1.5)

# These are legend items, not an image title or bottom caption.
fig.legend(handles=[Patch(fc='#e3e5e8',label='<2 successes'),
                    plt.Line2D([],[],marker='o',linestyle='none',color='#475569',label='Target position'),
                    Patch(fc='#eef2f5',ec='#a7b3c2',label='Bottle: size reference')],
           loc='center',bbox_to_anchor=(.53,.553),ncol=3,frameon=False,fontsize=10)
buffer=BytesIO();fig.savefig(buffer,format='png',dpi=170,facecolor='white')
Image.open(buffer).save(ROOT/'assets/images/ai-worker-grasp-consistency.webp','WEBP',quality=94)
