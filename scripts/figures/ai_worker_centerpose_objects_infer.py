import sys, json, numpy as np, yaml, cv2
sys.path.insert(0,'/opt/centerpose')
from engine import CenterPoseEngine
cfg=yaml.safe_load(open('/opt/centerpose/config/engine.yaml'))
class Cam:
    def __init__(s,K): s.K=np.array(K)
    def fx(s): return s.K[0,0]
    def fy(s): return s.K[1,1]
    def cx(s): return s.K[0,2]
    def cy(s): return s.K[1,2]
    def project_3d_to_pixel(s,p): q=s.K@np.asarray(p); return q[0]/q[2],q[1]/q[2]
    def project_pixel_to_3d_ray(s,uv): r=np.array([(uv[0]-s.cx())/s.fx(),(uv[1]-s.cy())/s.fy(),1.0]); return r/np.linalg.norm(r)
# 물체별 실제 크기 [폭, 높이, 깊이] m (CenterPose 박스 축: 높이 = y)
# 병: engine.yaml 값, 그릇·머그: LIBERO OBJ 경계, 봉지 3종: 쇼룸 USD 경계(앞면이 카메라를 향하게 배치), 커피캔: TOP 더블랙 275ml USD 경계
SIZES={'upright':cfg['object_size_m'],'lying':cfg['object_size_m'],
       'bowl':[0.1698,0.0707,0.1663],'mug':[0.1263,0.1349,0.0906],'bag':[0.1273,0.1931,0.0851],
       'chestnut':[0.1183,0.1787,0.0785],'jelly':[0.1498,0.2032,0.0578],'can':[0.064,0.128,0.064]}
res={}
for thr in (cfg['threshold'],0.01):
    c=dict(cfg,threshold=thr); e=CenterPoseEngine(c)
    for n in SIZES:
        img=cv2.imread(f'/data/{n}_rgb.png')  # 서버와 같은 bgr8 입력
        meta=json.load(open(f'/data/{n}_meta.json')); dep=np.load(f'/data/{n}_depth.npy')
        dets=e.detect(img); out=[]
        for d in sorted(dets,key=lambda d:-d['score']):
            r=dict(score=float(d['score']),bbox=np.asarray(d['bbox']).tolist(),keypoints=np.asarray(d['kps_displacement_mean']).reshape(8,2).tolist())
            try:
                center,size,det=e.estimate(d,dep,Cam(meta['K'])); r.update(det,center=center.tolist())
            except Exception as ex: r['estimate_error']=str(ex)
            try:
                es=CenterPoseEngine.__new__(CenterPoseEngine); es.cfg=dict(c,object_size_m=SIZES[n])   # 실제 엔진과 같은 SQPnP, 크기만 물체별 (그림은 raw_position·회전만 사용)
                center,size,det=es.estimate(d,dep,Cam(meta['K'])); r['sized']=dict(det,center=center.tolist(),size=size.tolist())
                ei=CenterPoseEngine.__new__(CenterPoseEngine); ei.cfg=dict(es.cfg,pnp_method='ITERATIVE')   # SQPnP와 비교용
                center,size,det=ei.estimate(d,dep,Cam(meta['K'])); r['sized_iter']=dict(det,center=center.tolist(),size=size.tolist())
            except Exception as ex: r['sized_error']=str(ex)
            out.append(r)
        res.setdefault(n,{})[str(thr)]=out
        print(n,thr,[round(o['score'],3) for o in out][:5],flush=True)
json.dump(res,open('/data/infer.json','w'))
