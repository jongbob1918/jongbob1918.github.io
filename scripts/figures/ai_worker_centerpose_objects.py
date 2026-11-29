# CenterPose 병 모델이 무엇을 병으로 잡는지: 서 있는 병 · 그릇 · 머그컵 · 과자 봉지 · 누운 병
# 0) Isaac Lab(cyclo_lab 컨테이너) 쇼룸 p35 장면에서 물체만 바꿔 머리 카메라 RGB·depth 캡처 -> cp_obj/
#    docker cp ai_worker_centerpose_objects_capture.py cyclo_lab:/tmp/  (그릇·머그 OBJ는 LIBERO 에셋, 텍스처 1024px로 축소해 /tmp/bowl, /tmp/mug)
#    docker exec cyclo_lab bash -lc "unset DISPLAY; PYNPUT_BACKEND=dummy /workspace/cyclo_lab/third_party/IsaacLab/isaaclab.sh -p /tmp/ai_worker_centerpose_objects_capture.py"
# 1) 실험과 같은 ONNX·설정(engine.yaml, 임계값 0.3)으로 전체 화면 추론 -> cp_obj/infer.json
#    docker run --rm -v .../centerpose/runtime:/opt/centerpose -v .../centerpose/models:/models -v $PWD/cp_obj:/data \
#      --entrypoint /opt/venv/bin/python3 cyclo/centerpose:dev /data/ai_worker_centerpose_objects_infer.py
# 2) 위: 물체 주변 확대 + 클릭 위치(물체)를 포함하는 검출의 키포인트 박스
#    아래: RViz에 띄우던 depth_corrected_box(visualization.py)와 같은 박스를 depth 포인트클라우드 위에 표시
#          (중심 = depth 보정 위치, 회전 = PnP 추정 회전, 크기 = 병 평균 크기)
import io, json, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from PIL import Image
from scipy.spatial.transform import Rotation as R
fm.fontManager.addfont('/usr/share/fonts/truetype/nanum/NanumSquareRoundB.ttf')
plt.rcParams['font.family']=['NanumSquareRound']
r=json.load(open('cp_obj/infer.json'))
K=np.array(json.load(open('cp_obj/upright_meta.json'))['K'])
cam0=json.load(open('/home/jm0623/dev_ws/cyclo_lab/scripts/tools/fixed40_capture/scenes.json'))['p35']['reference']['initial_camera']
cases=[('upright','서 있는 녹차병',(635,495)),('bowl','흰 그릇',(625,540)),('mug','머그컵',(634,495)),
       ('bag','땅콩 봉지',(626,505)),('lying','누운 녹차병',(660,545))]   # 물체 위 클릭 픽셀
x0,x1,y0,y1=430,860,380,705          # 다섯 장면 모두 물체가 같은 자리(p35)에 있다
signs=np.array([[a,b,c] for a in(-1,1) for b in(-1,1) for c in(-1,1)])
def edges(P,plot,obj=None,**kw):
    # obj: 물체 좌표 꼭짓점. 좌표 하나만 다른 꼭짓점끼리 잇는다(꼭짓점 순서와 무관)
    if obj is None: pairs=[(i,i^b) for i in range(8) for b in (1,2,4) if i^b>i]
    else:
        O=np.asarray(obj); pairs=[(i,j) for i in range(8) for j in range(i+1,8) if (np.abs(O[i]-O[j])>1e-9).sum()==1]
    for i,j in pairs: plot(*P[[i,j]].T,**kw)
def cloud_panel(n,d,ok):
    meta=json.load(open(f'cp_obj/{n}_meta.json')); K=np.array(meta['K'])
    # 캡처 시 meta의 pos_w는 갱신 전 값이라, 같은 p35 상태의 기록된 카메라 자세를 쓴다
    w,x,y,z=cam0['quaternion_wxyz']; Rwc=R.from_quat([x,y,z,w]); tc=np.array(cam0['position'])
    dep=np.load(f'cp_obj/{n}_depth.npy'); rgb=np.asarray(Image.open(f'cp_obj/{n}_rgb.png').convert('RGB'))/255
    v,u=np.mgrid[0:dep.shape[0],0:dep.shape[1]]
    Pw=Rwc.apply(np.stack([(u-K[0,2])/K[0,0]*dep,(v-K[1,2])/K[1,1]*dep,dep],-1).reshape(-1,3))+tc; C=rgb.reshape(-1,3)
    table=meta['table']; o=np.array(json.load(open('cp_obj/upright_meta.json'))['bottle'][:2])
    rad=np.hypot(Pw[:,0]-o[0],Pw[:,1]-o[1])
    # 테이블 상판은 넓게, 그 위는 물체 주변만(가까운 그리퍼 끝을 제외)
    m=((rad<0.2)&(Pw[:,2]>table-0.02)&(Pw[:,2]<table+0.01))|((rad<0.12)&(Pw[:,2]>=table+0.01)&(Pw[:,2]<table+0.28))
    f3=plt.figure(figsize=(5,5),dpi=200); a3=f3.add_subplot(111,projection='3d')
    a3.scatter(*Pw[m].T,c=C[m],s=0.8,linewidths=0,depthshade=False)
    if d is not None and 'center' in d:
        sb=d['shape_box']; box=Rwc.apply(np.array(sb['corners_cam']))+tc
        edges(box,a3.plot,color='#ff7a1a',lw=2 if ok else 1.6,ls='-' if ok else (0,(3,2)),obj=sb['corners_obj'])
    c0=np.r_[o,table+0.11]; rr=0.17
    a3.set_xlim(c0[0]-rr,c0[0]+rr); a3.set_ylim(c0[1]-rr,c0[1]+rr); a3.set_zlim(c0[2]-rr,c0[2]+rr)
    look=np.degrees(np.arctan2(*(o-tc[:2])[::-1]))
    a3.view_init(elev=18,azim=look+180-50); a3.set_box_aspect((1,1,1),zoom=1.3); a3.set_axis_off()
    buf=io.BytesIO(); f3.savefig(buf,format='png',facecolor='white'); plt.close(f3)
    im=Image.open(buf).convert('RGB'); a=np.asarray(im); ys,xs=np.where(a.min(2)<245)
    return im.crop((xs.min()-15,ys.min()-15,xs.max()+15,ys.max()+15))
fig=plt.figure(figsize=(17,6.6),dpi=160)
gs=fig.add_gridspec(2,5,height_ratios=[1,1.15],wspace=0.04,hspace=0.04)
for k,(n,title,(u,v)) in enumerate(cases):
    ax=fig.add_subplot(gs[0,k])
    ax.imshow(np.asarray(Image.open(f'cp_obj/{n}_rgb.png').convert('RGB'))[y0:y1,x0:x1],extent=(x0,x1,y1,y0))
    hit=[d for d in r[n]['0.01'] if d['bbox'][0]<=u<=d['bbox'][2] and d['bbox'][1]<=v<=d['bbox'][3]]
    d=hit[0] if hit else None; ok=d is not None and d['score']>=0.3
    if d is not None:
        sb=d['shape_box']; Pc=np.array(sb['corners_cam']); uv=(Pc@K.T)[:,:2]/(Pc@K.T)[:,2:]
        edges(uv,ax.plot,color='#ff7a1a',lw=2 if ok else 1.6,ls='-' if ok else (0,(3,2)),obj=sb['corners_obj'])
        label=f"bottle {d['score']:.2f}"+('' if ok else ' · 임계값 미만')
    else: label='검출 없음'
    ax.set_xlim(x0,x1); ax.set_ylim(y1,y0); ax.axis('off')
    ax.set_title(f'{title}\n{label}',loc='left',fontsize=13,color='#222',linespacing=1.4)
    ar=fig.add_subplot(gs[1,k]); ar.imshow(cloud_panel(n,d,ok)); ar.axis('off')
for row,txt in ((0,'머리 카메라 영상'),(1,'포인트클라우드 위 RViz 박스')):
    p=fig.axes[row].get_position()
    fig.text(0.115,(p.y0+p.y1)/2,txt,rotation=90,ha='right',va='center',fontsize=12,color='#444')
plt.savefig('cp_objects.png',facecolor='white',bbox_inches='tight',pad_inches=0.06)
