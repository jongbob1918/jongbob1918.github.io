# CenterPose 보정 결과: depth로 위치를 다시 잡고, 그리퍼 방향은 로봇 베이스 기준 고정 자세로 바꾼 박스.
# 입력은 ai_worker_centerpose_camera_cloud.py와 같다(실험 trial 기록 + cyclo_lab에서 재렌더링한 cp_viz/).
# 보정 규칙(cyclo_brain/thirdparty/centerpose/runtime/engine.py):
#   위치 = PnP 중심을 지나는 카메라 광선 위, 깊이 = 중심 픽셀 5×5 depth 중앙값 + 병 크기 평균/2
#   방향 = gripper_orientation_base_xyzw [0,0,0,1] (로봇 베이스 축 그대로), 병 높이는 베이스 z축
import io, json, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from PIL import Image
from scipy.spatial.transform import Rotation as R
fm.fontManager.addfont('/usr/share/fonts/truetype/nanum/NanumSquareRoundB.ttf')
plt.rcParams['font.family']=['NanumSquareRound']
root='/home/jm0623/dev_ws/sw_jongbob_secret_repo/cyclo_intelligence/docker/workspace/automatic_collection/paired_ab_20261116_fixed40_continuation'
sc=json.load(open('/home/jm0623/dev_ws/cyclo_lab/scripts/tools/fixed40_capture/scenes.json'))
cases=[('p35','466','Near center'),('p07','490','Far edge')]
RAW='#9a9a9a'; COR='#ff7a1a'
signs=np.array([[a,b,c] for a in(-1,1) for b in(-1,1) for c in(-1,1)])
def edges(P,plot,**kw):
    for i in range(8):
        for b in (1,2,4):
            j=i^b
            if j>i: plot(*P[[i,j]].T,**kw)
fig=plt.figure(figsize=(12,7.4),dpi=160)
gs=fig.add_gridspec(2,2,width_ratios=[1.6,1],wspace=0.02,hspace=0.18)
for k,(pos,trial,title) in enumerate(cases):
    det=json.loads(json.loads(open(f'{root}/{trial}/candidate_audit.jsonl').readline())['message'])['details']
    ic=sc[pos]['reference']['initial_camera']; w,x,y,z=ic['quaternion_wxyz']
    Rwc=R.from_quat([x,y,z,w]); tc=np.array(ic['position']); K=np.array(ic['intrinsic'])
    ro=R.from_quat(det['rotation_xyzw']); traw=np.array(det['raw_position']); s=np.array(det['raw_size'])
    tcor=np.array(det['center']); rg=R.from_quat(det['grasp_quaternion'])   # 카메라 축 기준 고정 자세
    sb=np.array([s[0],s[2],s[1]])                                           # 베이스 축: 높이를 z로
    raw_c=ro.apply(signs*s/2)+traw; cor_c=rg.apply(signs*sb/2)+tcor          # 카메라 좌표 8 꼭짓점
    bp=np.array(sc[pos]['reference']['objects']['pick_bottle']['pose'][:3])
    to_w=lambda p:Rwc.apply(p)+tc
    e_raw=np.linalg.norm((to_w(traw)-bp)[:2]); e_cor=np.linalg.norm((to_w(tcor)-bp)[:2])
    L=0.13; axes3=((rg.apply([L*.6,0,0]),'#ff3b3b'),(rg.apply([0,L*.6,0]),'#22c022'),(rg.apply([0,0,L]),'#3b8bff'))
    # 왼쪽: Head camera + 보정 전(회색 점선)·보정 후(주황) 박스, 고정 자세 축
    ax=fig.add_subplot(gs[k,0])
    ax.imshow(np.asarray(Image.open(f'{root}/{trial}/006_EXECUTING.png').convert('RGB')))
    proj=lambda P:(P@K.T)[...,:2]/(P@K.T)[...,2:]
    edges(np.array(det['keypoints']),ax.plot,color=RAW,lw=1.1,ls=(0,(3,2)))
    edges(proj(cor_c),ax.plot,color=COR,lw=1.5)
    c=proj(tcor)
    for v,col in axes3:
        e=proj(tcor+v); ax.plot([c[0],e[0]],[c[1],e[1]],color=col,lw=2.2,solid_capstyle='round')
    ax.set_xlim(0,1280); ax.set_ylim(720,0); ax.axis('off')
    ax.set_title(title, loc='left', fontsize=12, color='#444')
    # 오른쪽: 재렌더링 depth 컬러 포인트클라우드 + 두 박스
    d=np.load(f'cp_viz/{pos}_depth.npy'); rgb=np.asarray(Image.open(f'cp_viz/{pos}_rgb.png').convert('RGB'))/255
    v,u=np.mgrid[0:720,0:1280]
    Pw=to_w(np.stack([(u-K[0,2])/K[0,0]*d,(v-K[1,2])/K[1,1]*d,d],-1).reshape(-1,3)); C=rgb.reshape(-1,3)
    Rw,Cw=to_w(raw_c),to_w(cor_c); cw=to_w(tcor)
    allp=np.r_[Rw,Cw,bp[None]+[0,0,-0.1],bp[None]+[0,0,0.12]]
    c0=(allp.max(0)+allp.min(0))/2; r=(allp.max(0)-allp.min(0)).max()/2+0.03
    h,e=np.histogram(Pw[np.hypot(Pw[:,0]-bp[0],Pw[:,1]-bp[1])<0.3,2],bins=400); tz=e[h.argmax()]+0.002
    near=np.hypot(Pw[:,0]-bp[0],Pw[:,1]-bp[1])<0.06
    mm=(np.abs(Pw-c0)<r).all(1)&(((Pw[:,2]<tz+0.01)&(Pw[:,2]>tz-0.03))|(near&(Pw[:,2]>tz)))
    f3=plt.figure(figsize=(6,6),dpi=220); a3=f3.add_subplot(111,projection='3d')
    a3.scatter(*Pw[mm].T,c=C[mm],s=0.6,linewidths=0,depthshade=False)
    edges(Rw,a3.plot,color=RAW,lw=1.2,ls=(0,(3,2)))
    edges(Cw,a3.plot,color=COR,lw=1.6)
    for vec,col in axes3:
        a3.plot(*np.c_[cw,to_w(tcor+vec)],color=col,lw=2.4)
    hd=(cw-tc)[:2]/np.linalg.norm((cw-tc)[:2])                               # 카메라 시선 옆에서 본다
    a3.view_init(elev=8,azim=np.degrees(np.arctan2(hd[1],hd[0]))+90)
    a3.set_xlim(c0[0]-r,c0[0]+r); a3.set_ylim(c0[1]-r,c0[1]+r); a3.set_zlim(c0[2]-r,c0[2]+r)
    a3.set_box_aspect((1,1,1),zoom=1.25); a3.set_axis_off()
    buf=io.BytesIO(); f3.savefig(buf,format='png',facecolor='white',dpi=220); plt.close(f3)
    im=Image.open(buf).convert('RGB'); arr=np.asarray(im); ys,xs=np.where(arr.min(2)<245)
    im=im.crop((xs.min()-20,ys.min()-20,xs.max()+20,ys.max()+20))
    ar=fig.add_subplot(gs[k,1]); ar.imshow(im); ar.axis('off')
for a_,txt in ((fig.axes[0],'Head camera'),(fig.axes[1],'Corrected pose')):
    p=a_.get_position(); fig.text((p.x0+p.x1)/2,0.955,txt,ha='center',va='bottom',fontsize=12,color='#444')
from pathlib import Path
buffer = io.BytesIO()
fig.savefig(buffer, format='png', facecolor='white', bbox_inches='tight', pad_inches=0.08)
Image.open(buffer).convert('RGB').save(Path(__file__).resolve().parents[2] / 'assets/images/ai-worker-centerpose-corrected.webp', 'WEBP', quality=92)
