# CenterPose 병 모델이 무엇을 병으로 잡는지: 서 있는 병 · Coffee can · Mug · 과자 봉지 3종 · 그릇 · 누운 병
# 0) Isaac Lab(cyclo_lab 컨테이너) 쇼룸 p35 장면에서 물체만 바꿔 머리 카메라 RGB·depth 캡처 -> cp_obj/
#    docker cp ai_worker_centerpose_objects_capture.py cyclo_lab:/tmp/  (그릇·머그 OBJ는 LIBERO 에셋, 텍스처 1024px로 축소해 /tmp/bowl, /tmp/mug)
#    docker exec cyclo_lab bash -lc "unset DISPLAY; PYNPUT_BACKEND=dummy /workspace/cyclo_lab/third_party/IsaacLab/isaaclab.sh -p /tmp/ai_worker_centerpose_objects_capture.py"
# 1) 실험과 같은 ONNX·설정(engine.yaml, 임계값 0.3)으로 전체 화면 추론 -> cp_obj/infer.json
#    docker run --rm -v .../centerpose/runtime:/opt/centerpose -v .../centerpose/models:/models -v $PWD/cp_obj:/data \
#      --entrypoint /opt/venv/bin/python3 cyclo/centerpose:dev /data/ai_worker_centerpose_objects_infer.py
# 2) 위: 물체 주변 확대 + 클릭 위치(물체)를 포함하는 검출의 키포인트 박스
#    아래: 같은 키포인트를 물체별 실제 크기로 SQPnP한 위치·회전 그대로의 3D 박스(depth 보정 없음).
#          depth 보정(표면 + 크기 평균/2)은 서 있는 병 전용 가정이라 다른 물체에는 쓰지 않는다.
#          포인트클라우드는 박스 비교용 배경으로만 쓴다.
import io, json, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from PIL import Image
from scipy.spatial.transform import Rotation as R
fm.fontManager.addfont('/usr/share/fonts/truetype/nanum/NanumSquareRoundB.ttf')
plt.rcParams['font.family']=['NanumSquareRound']
r=json.load(open('cp_obj/infer.json'))
cam0=json.load(open('/home/jm0623/dev_ws/cyclo_lab/scripts/tools/fixed40_capture/scenes.json'))['p35']['reference']['initial_camera']
w,x,y,z=cam0['quaternion_wxyz']; Rwc=R.from_quat([x,y,z,w]); tc=np.array(cam0['position'])   # 캡처 meta의 pos_w는 갱신 전 값
K=np.array(json.load(open('cp_obj/upright_meta.json'))['K'])
cases=[('upright','Upright bottle',(635,495)),('can','Coffee can',(633,534)),('mug','Mug',(634,495)),
       ('bag','Peanut bag',(626,505)),('chestnut','Chestnut bag',(632,521)),('jelly','Jelly bag',(632,515)),
       ('bowl','Bowl',(625,540)),('lying','Lying bottle',(660,545))]   # 물체 위 클릭 픽셀
# 정답 세로축: 서 있는 물체는 월드 z, 누운 병은 병 길이축. 박스 세로축(CenterPose y)과의 각도를 제목에 적는다
HEIGHT={'bowl':0.0707,'mug':0.1349,'bag':0.1931,'chestnut':0.1787,'jelly':0.2032,'can':0.128}
def axis_err(n,d):
    if n=='lying':
        bb=json.load(open('cp_obj/lying_meta.json'))['bottle']; up=R.from_quat([bb[4],bb[5],bb[6],bb[3]]).apply([0,1,0])
    else: up=np.array([0,0,1.])
    hy=Rwc.apply(R.from_quat(d['sized']['rotation_xyzw']).apply([0,1,0]))
    return np.degrees(np.arccos(abs(hy@up)))
x0,x1,y0,y1=430,860,380,705          # 모든 장면 모두 물체가 같은 자리(p35)에 있다
signs=np.array([[a,b,c] for a in(-1,1) for b in(-1,1) for c in(-1,1)])
def edges(P,plot,**kw):
    for i in range(8):
        for b in (1,2,4):
            j=i^b
            if j>i: plot(*P[[i,j]].T,**kw)
AXL=0.07   # 자세 축 길이(m): x 빨강 · y(박스 세로축) 초록 · z 파랑
def pose_axes(e):
    ro=R.from_quat(e['rotation_xyzw'])
    return ((ro.apply([AXL*.7,0,0]),'#ff3b3b'),(ro.apply([0,AXL,0]),'#18b018'),(ro.apply([0,0,AXL*.7]),'#3b8bff'))
def style(ok): return dict(color='#ff7a1a',lw=2 if ok else 1.6,ls='-' if ok else (0,(3,2)))
def cloud_panel(n,d,ok):
    meta=json.load(open(f'cp_obj/{n}_meta.json'))
    dep=np.load(f'cp_obj/{n}_depth.npy'); rgb=np.asarray(Image.open(f'cp_obj/{n}_rgb.png').convert('RGB'))/255
    v,u=np.mgrid[0:dep.shape[0],0:dep.shape[1]]
    Pw=Rwc.apply(np.stack([(u-K[0,2])/K[0,0]*dep,(v-K[1,2])/K[1,1]*dep,dep],-1).reshape(-1,3))+tc; C=rgb.reshape(-1,3)
    table=meta['table']; o=np.array(json.load(open('cp_obj/upright_meta.json'))['bottle'][:2])
    rad=np.hypot(Pw[:,0]-o[0],Pw[:,1]-o[1])
    # 테이블 상판은 넓게, 그 위는 물체 주변만(가까운 그리퍼 끝을 제외)
    m=((rad<0.2)&(Pw[:,2]>table-0.02)&(Pw[:,2]<table+0.01))|((rad<0.12)&(Pw[:,2]>=table+0.01)&(Pw[:,2]<table+0.28))
    f3=plt.figure(figsize=(5,5),dpi=200); a3=f3.add_subplot(111,projection='3d')
    a3.scatter(*Pw[m].T,c=C[m],s=0.8,linewidths=0,depthshade=False)
    if d is not None:
        e=d['sized']; ro=R.from_quat(e['rotation_xyzw'])
        t=np.array(e['raw_position']); edges(Rwc.apply(ro.apply(signs*np.array(e['raw_size'])/2)+t)+tc,a3.plot,**style(ok))
        for v,col in pose_axes(e): a3.plot(*np.c_[Rwc.apply(t)+tc,Rwc.apply(t+v)+tc],color=col,lw=2.6,solid_capstyle='round')
    c0=np.r_[o,table+0.11]; rr=0.17
    a3.set_xlim(c0[0]-rr,c0[0]+rr); a3.set_ylim(c0[1]-rr,c0[1]+rr); a3.set_zlim(c0[2]-rr,c0[2]+rr)
    look=np.degrees(np.arctan2(*(o-tc[:2])[::-1]))
    a3.view_init(elev=18,azim=look+180-50); a3.set_box_aspect((1,1,1),zoom=1.3); a3.set_axis_off()
    buf=io.BytesIO(); f3.savefig(buf,format='png',facecolor='white'); plt.close(f3)
    return Image.open(buf).convert('RGB')
def crop_all(ims):   # 모든 칸을 같은 영역으로 잘라 정렬을 맞춘다
    box=np.array([np.r_[xs.min(),ys.min(),xs.max(),ys.max()] for xs,ys in
                  [np.where(np.asarray(i).min(2)<245)[::-1] for i in ims]])
    b=(box[:,0].min()-15,box[:,1].min()-15,box[:,2].max()+15,box[:,3].max()+15)
    return [i.crop(b) for i in ims]
NC=4
fig=plt.figure(figsize=(3.4*NC,13.6),dpi=160)
outer=fig.add_gridspec(2,1,hspace=0.16)
grids=[outer[i].subgridspec(2,NC,height_ratios=[1,1.15],wspace=0.04,hspace=0.04) for i in range(2)]
clouds=[]; cloud_axes=[]; first=[]
for k,(n,title,(u,v)) in enumerate(cases):
    g=grids[k//NC]; col=k%NC
    hit=[d for d in r[n]['0.01'] if d['bbox'][0]<=u<=d['bbox'][2] and d['bbox'][1]<=v<=d['bbox'][3]]
    d=hit[0] if hit else None; ok=d is not None and d['score']>=0.3
    label='No detection' if d is None else f"bottle {d['score']:.2f}"+('' if ok else ' · Below threshold')+f"\nAxis error: {axis_err(n,d):.0f}°"
    ax=fig.add_subplot(g[0,col])
    ax.imshow(np.asarray(Image.open(f'cp_obj/{n}_rgb.png').convert('RGB'))[y0:y1,x0:x1],extent=(x0,x1,y1,y0))
    if d is not None:
        edges(np.array(d['keypoints']),ax.plot,**style(ok))
        t=np.array(d['sized']['raw_position']); pr=lambda p:(K@p)[:2]/(K@p)[2]; c=pr(t)
        for vv,cc in pose_axes(d['sized']): e2=pr(t+vv); ax.plot([c[0],e2[0]],[c[1],e2[1]],color=cc,lw=2.4,solid_capstyle='round')
    ax.set_xlim(x0,x1); ax.set_ylim(y1,y0); ax.axis('off')
    ax.set_title(title, loc='left', fontsize=12, color='#444')
    clouds.append(cloud_panel(n,d,ok))
    ar=fig.add_subplot(g[1,col]); ar.axis('off'); cloud_axes.append(ar)
    if col==0: first+=[ax,ar]
for ar,im in zip(cloud_axes,crop_all(clouds)): ar.imshow(im)
for a_,txt in zip(first,['Head camera','PnP box']*2):
    p=a_.get_position()
    fig.text(p.x0-0.006,(p.y0+p.y1)/2,txt,rotation=90,ha='right',va='center',fontsize=12,color='#444')
from pathlib import Path
buffer = io.BytesIO()
fig.savefig(buffer, format='png', facecolor='white', bbox_inches='tight', pad_inches=0.08)
Image.open(buffer).convert('RGB').save(Path(__file__).resolve().parents[2] / 'assets/images/ai-worker-centerpose-objects.webp', 'WEBP', quality=92)
