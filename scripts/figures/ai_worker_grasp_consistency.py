"""Plot within-position grasp deviations from saved collection poses.

Position: RMS distance from the position mean. Orientation: mean geodesic
angle from the rotation mean. Include positions with >= 2 successful grasps.
"""
import json
from pathlib import Path
from io import BytesIO
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy.spatial.transform import Rotation
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
DATA=ROOT/'assets/data/ai-worker-grasp-consistency.json'
if not DATA.exists():
    src=Path('/home/jm0623/dev_ws/sw_jongbob_secret_repo/cyclo_intelligence/docker/workspace/automatic_collection')
    records=[]
    for folder in ['paired_ab_20261116_fixed40_continuation','paired_ab_20261116_224522_3f67ef0c']:
        records += [x for x in json.loads((src/folder/'results.json').read_text()) if x.get('attempt')]
    values={}
    for model in ['centerpose','graspnet']:
        values[model]=[]
        for pos in sorted({x['trial']['position'] for x in records}):
            poses=[x['attempt']['selected_target']['grasp']['pose'] for x in records if x['trial']['condition']==model and x['trial']['position']==pos and x['attempt'].get('success')]
            if len(poses)<2:continue
            xyz=np.array([[r['position'][k] for k in 'xyz'] for r in poses]);rot=Rotation.from_quat([[r['orientation'][k] for k in 'xyzw'] for r in poses])
            values[model].append(dict(position=pos,n=len(poses),position_rms_mm=float(np.sqrt(np.mean(np.sum((xyz-xyz.mean(0))**2,axis=1)))*1000),orientation_mean_deg=float(np.mean(np.rad2deg((rot*rot.mean().inv()).magnitude())))))
    DATA.write_text(json.dumps(values,indent=2)+'\n')
d=json.loads(DATA.read_text());fig,axes=plt.subplots(1,2,figsize=(12,3.6),layout='constrained')
for ax,key,label in zip(axes,['position_rms_mm','orientation_mean_deg'],['Position deviation (mm)','Orientation deviation (°)']):
    for i,(model,color) in enumerate([('centerpose','#ea580c'),('graspnet','#2563eb')]):
        v=np.array([r[key] for r in d[model]]);jitter=np.random.default_rng(42).uniform(-.16,.16,len(v));med=np.median(v)
        ax.scatter(v,i+jitter,s=15,alpha=.65,color=color);ax.plot([med,med],[i-.23,i+.23],color='#334155',lw=1.4);ax.annotate(f'Median {med:.1f}',(med,i-.27),ha='center',fontsize=10)
    ax.set(xlabel=label,yticks=[0,1],yticklabels=['CenterPose','GraspNet'],ylim=(1.5,-.65),xlim=(-.5,None));ax.grid(axis='x',alpha=.15);ax.spines[['top','right','left']].set_visible(False);ax.tick_params(axis='y',length=0)
b=BytesIO();fig.savefig(b,format='png',dpi=170,facecolor='white');Image.open(b).save(ROOT/'assets/images/ai-worker-grasp-consistency.webp','WEBP',quality=92)
