# 같은 CenterPose 키포인트로 SQPnP(실제 설정)와 ITERATIVE PnP를 비교한다.
# 입력: ai_worker_centerpose_objects.py와 같은 cp_obj/ (infer.json의 sized·sized_iter: 물체별 실제 크기, depth 보정 없는 PnP 위치·회전)
import io, json, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.lines import Line2D
from PIL import Image
from scipy.spatial.transform import Rotation as R
fm.fontManager.addfont('/usr/share/fonts/truetype/nanum/NanumSquareRoundB.ttf')
plt.rcParams['font.family']=['NanumSquareRound']
r=json.load(open('cp_obj/infer.json'))
K=np.array(json.load(open('cp_obj/upright_meta.json'))['K'])
cam0=json.load(open('/home/jm0623/dev_ws/cyclo_lab/scripts/tools/fixed40_capture/scenes.json'))['p35']['reference']['initial_camera']
w,x,y,z=cam0['quaternion_wxyz']; Rwc=R.from_quat([x,y,z,w]); tc=np.array(cam0['position'])
cases=[('upright','서 있는 녹차병'),('bowl','흰 그릇'),('mug','머그컵'),('bag','땅콩 봉지')]
STY={'sized':dict(color='#ff7a1a',lw=2.0,ls='-'),'sized_iter':dict(color='#2f6fdb',lw=1.8,ls=(0,(4,2)))}
x0,x1,y0,y1=430,860,330,705
signs=np.array([[a,b,c] for a in(-1,1) for b in(-1,1) for c in(-1,1)])
def edges(P,plot,**kw):
    for i in range(8):
        for b in (1,2,4):
            j=i^b
            if j>i: plot(*P[[i,j]].T,**kw)
def corners(e):   # 카메라 좌표 8 꼭짓점: PnP 위치(raw_position)·회전, 물체별 크기
    return R.from_quat(e['rotation_xyzw']).apply(signs*np.array(e['raw_size'])/2)+np.array(e['raw_position'])
def cloud_panel(n,d):
    dep=np.load(f'cp_obj/{n}_depth.npy'); rgb=np.asarray(Image.open(f'cp_obj/{n}_rgb.png').convert('RGB'))/255
    v,u=np.mgrid[0:dep.shape[0],0:dep.shape[1]]
    Pw=Rwc.apply(np.stack([(u-K[0,2])/K[0,0]*dep,(v-K[1,2])/K[1,1]*dep,dep],-1).reshape(-1,3))+tc; C=rgb.reshape(-1,3)
    meta=json.load(open(f'cp_obj/{n}_meta.json')); table=meta['table']
    o=np.array(json.load(open('cp_obj/upright_meta.json'))['bottle'][:2]); rad=np.hypot(Pw[:,0]-o[0],Pw[:,1]-o[1])
    m=((rad<0.2)&(Pw[:,2]>table-0.02)&(Pw[:,2]<table+0.01))|((rad<0.12)&(Pw[:,2]>=table+0.01)&(Pw[:,2]<table+0.28))
    f3=plt.figure(figsize=(5,5),dpi=200); a3=f3.add_subplot(111,projection='3d')
    a3.scatter(*Pw[m].T,c=C[m],s=0.8,linewidths=0,depthshade=False)
    for k in ('sized','sized_iter'): edges(Rwc.apply(corners(d[k]))+tc,a3.plot,**STY[k])
    c0=np.r_[o,table+0.14]; rr=0.2
    a3.set_xlim(c0[0]-rr,c0[0]+rr); a3.set_ylim(c0[1]-rr,c0[1]+rr); a3.set_zlim(c0[2]-rr,c0[2]+rr)
    look=np.degrees(np.arctan2(*(o-tc[:2])[::-1]))
    a3.view_init(elev=18,azim=look+180-50); a3.set_box_aspect((1,1,1),zoom=1.3); a3.set_axis_off()
    buf=io.BytesIO(); f3.savefig(buf,format='png',facecolor='white'); plt.close(f3)
    im=Image.open(buf).convert('RGB'); a=np.asarray(im); ys,xs=np.where(a.min(2)<245)
    return im.crop((xs.min()-15,ys.min()-15,xs.max()+15,ys.max()+15))
fig=plt.figure(figsize=(14,7),dpi=160)
gs=fig.add_gridspec(2,4,height_ratios=[1,1.2],wspace=0.04,hspace=0.04)
for k,(n,title) in enumerate(cases):
    d=[e for e in r[n]['0.01'] if e['bbox'][1]>350][0]; a,b=d['sized'],d['sized_iter']
    dz=(b['raw_position'][2]-a['raw_position'][2])*100
    ang=np.degrees((R.from_quat(a['rotation_xyzw']).inv()*R.from_quat(b['rotation_xyzw'])).magnitude())
    ax=fig.add_subplot(gs[0,k])
    ax.imshow(np.asarray(Image.open(f'cp_obj/{n}_rgb.png').convert('RGB'))[y0:y1,x0:x1],extent=(x0,x1,y1,y0))
    for key in ('sized','sized_iter'):
        P=corners(d[key]); uv=(P@K.T)[:,:2]/(P@K.T)[:,2:]; edges(uv,ax.plot,**STY[key])
    ax.set_xlim(x0,x1); ax.set_ylim(y1,y0); ax.axis('off')
    ax.set_title(f'{title}\n깊이 차 {dz:+.1f}cm · 회전 차 {ang:.1f}°',loc='left',fontsize=13,color='#222',linespacing=1.4)
    ar=fig.add_subplot(gs[1,k]); ar.imshow(cloud_panel(n,d)); ar.axis('off')
fig.legend([Line2D([],[],**STY['sized']),Line2D([],[],**STY['sized_iter'])],['SQPnP (실제 설정)','ITERATIVE'],
           loc='upper right',ncol=2,frameon=False,fontsize=12,bbox_to_anchor=(0.99,1.03))
plt.savefig('cp_pnp_compare.png',facecolor='white',bbox_inches='tight',pad_inches=0.06)
