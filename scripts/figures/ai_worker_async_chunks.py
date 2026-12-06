"""Conceptual asynchronous chunk timing; curves are illustrative, not logged data.
References:
https://www.pi.website/research/real_time_chunking
https://docs.robotis.com/docs/software/cyclo/intelligence/model_inference/
"""
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import FancyBboxPatch
ROOT=Path(__file__).resolve().parents[2]
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':12,'svg.fonttype':'none'})
blue,orange,ink='#2864a0','#d67b32','#243349'
fig,(ax,bx)=plt.subplots(2,1,figsize=(11,7),gridspec_kw={'height_ratios':[1,1.35]},layout='constrained')
fig.set_facecolor('#fafafa')
for a in (ax,bx):
 a.set_facecolor('#fafafa');a.spines[['top','right','left']].set_visible(False)
 a.spines['bottom'].set_color('#b7c0cd');a.tick_params(length=0,labelcolor=ink)
ax.set(xlim=(0,10),ylim=(-.6,2),yticks=[.15,1.2],yticklabels=['Robot','Model'],xticks=[])
for x,w,y,color,label in [(0,6,.0,blue,'Execute previous chunk'),(6,4,.0,orange,'Execute next chunk'),(2,3,1.05,orange,'Predict next chunk')]:
 ax.add_patch(FancyBboxPatch((x,y),w,.45,boxstyle='round,pad=0.02,rounding_size=0.08',facecolor=color,edgecolor='none'))
 ax.text(x+w/2,y+.225,label,ha='center',va='center',color='white',fontsize=11)
for x,label in [(2,'Observation'),(5,'Prediction ready'),(6,'Join')]:
 ax.axvline(x,ymin=.1,ymax=.82,color='#8d98a8',ls=':',lw=1.1)
 ax.text(x,1.77,label,ha='center',fontsize=10,color=ink)
ax.annotate('',xy=(5,.78),xytext=(2,.78),arrowprops={'arrowstyle':'<->','color':ink})
ax.text(3.5,.84,'Inference delay',ha='center',fontsize=10,color=ink)
ax.text(10,-.43,'Time →',ha='right',color=ink)
# Hypothetical raw model predictions, before alignment, interpolation or blending.
t=np.linspace(0,8,81);old=.32+.11*t+.12*np.sin(t*.65)
u=np.linspace(2,10,81);new=.40+.055*(u-2)+.06*np.sin((u-2)*.7)
bx.plot(t,old,color=blue,lw=3,label='Previous prediction')
bx.plot(u,new,color=orange,lw=3,label='New prediction')
bx.axvspan(2,5,color=orange,alpha=.09)
bx.axvline(6,color='#8d98a8',ls=':',lw=1.2)
q1=np.interp(6,t,old);q2=np.interp(6,u,new)
bx.annotate('',xy=(6,q1),xytext=(6,q2),arrowprops={'arrowstyle':'<->','color':'#b33e4b','lw':2})
bx.text(6.25,(q1+q2)/2,'Predictions may disagree',va='center',color='#b33e4b',fontsize=11)
bx.set(xlim=(0,10),ylim=(.1,1.5),yticks=[],xticks=[2,5,6],xticklabels=['Observation','Ready','Join'],ylabel='Joint command',xlabel='Time →')
bx.legend(loc='upper left',frameon=False,ncol=2,fontsize=11)
bx.text(.99,.97,'Illustrative · before postprocessing',ha='right',va='top',transform=bx.transAxes,fontsize=9,color='#6b7280')
fig.savefig(ROOT/'assets/images/ai-worker-async-chunks.svg',facecolor=fig.get_facecolor())
fig.savefig('/tmp/ai-worker-async-chunks.png',dpi=140,facecolor=fig.get_facecolor())

svg = ROOT / 'assets/images/ai-worker-async-chunks.svg'
svg.write_text('\n'.join(line.rstrip() for line in svg.read_text().splitlines()) + '\n')
