"""Render logged p38 targets at equal scale, with a schematic bottle reference.

The bottle is a 68 x 220 mm size reference centered on the CenterPose mean,
not a recovered mesh/contact estimate. Gripper outlines are schematic.
Target positions and orientations are the actual logged arm_base_link poses.
"""
import json
from io import BytesIO
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Polygon
from scipy.spatial.transform import Rotation
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
d = json.loads((ROOT / 'assets/data/ai-worker-grasp-consistency-example.json').read_text())
rows = d['poses']
center = np.mean([[r['pose']['position'][k] for k in 'xyz'] for r in rows['centerpose']], axis=0)
colors = {7: '#2563eb', 8: '#e56824'}
fig, axes = plt.subplots(2, 2, figsize=(10, 8), layout=None)
for row, model in enumerate(['centerpose', 'graspnet']):
    for col, dims in enumerate([(0, 1), (0, 2)]):
        ax = axes[row, col]
        if col == 0:
            ax.add_patch(Circle((0, 0), 34, fc='#edf1f5', ec='#94a3b8', lw=1))
        else:
            outline = [(-34,-110),(34,-110),(34,65),(14,90),(14,110),(-14,110),(-14,90),(-34,65)]
            ax.add_patch(Polygon(outline, fc='#edf1f5', ec='#94a3b8', lw=1))
        for r in sorted(rows[model], key=lambda r: r['repeat'] in colors):
            p = (np.array([r['pose']['position'][k] for k in 'xyz']) - center)*1000
            rot = Rotation.from_quat([r['pose']['orientation'][k] for k in 'xyzw']) * Rotation.from_euler('y', np.pi/2)
            a, y = rot.apply([1,0,0]), rot.apply([0,1,0])
            u = np.array([p+a*35+y*45, p-a*35+y*45, p-a*35-y*45, p+a*35-y*45])
            chosen = r['repeat'] in colors
            color = colors.get(r['repeat'], '#a8b3c2')
            ax.plot(u[:, dims[0]], u[:, dims[1]], color=color, lw=2.2 if chosen else .8, alpha=.85 if chosen else .35)
            tail = np.array([p-a*35,p-a*110])
            ax.plot(tail[:,dims[0]],tail[:,dims[1]],color=color,lw=1.4,alpha=.85 if chosen else .25)
            if chosen:
                ax.scatter(p[dims[0]],p[dims[1]],s=30,color=color,zorder=5)
        ax.set_aspect('equal')
        ax.set_xlim(-145,80); ax.set_ylim(-125,125)
        ax.set_xlabel('X (mm)'); ax.set_ylabel(('Y' if col==0 else 'Z')+' (mm)')
        ax.set_xticks([-100,-50,0,50]);ax.set_yticks([-100,-50,0,50,100])
        ax.grid(alpha=.15);ax.spines[['top','right']].set_visible(False)
        ax.text(.03,.97,model.replace('centerpose','CenterPose').replace('graspnet','GraspNet')+' / '+('Top' if col==0 else 'Side'),transform=ax.transAxes,va='top',fontsize=11)
fig.legend([plt.Line2D([],[],color=colors[7],lw=2),plt.Line2D([],[],color=colors[8],lw=2),plt.Line2D([],[],color='#a8b3c2',lw=1)],['Trial 8','Trial 9','Other successful trials'],loc='upper center',ncol=3,frameon=False)
fig.subplots_adjust(top=.92, bottom=.07, left=.08, right=.98, hspace=.27, wspace=.2)
b = BytesIO();fig.savefig(b,format='png',dpi=170,facecolor='white')
Image.open(b).save(ROOT/'assets/images/ai-worker-grasp-consistency.webp','WEBP',quality=92)
