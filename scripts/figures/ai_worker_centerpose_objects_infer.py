import sys, json, numpy as np, yaml, cv2
sys.path.insert(0,'/opt/centerpose')
from engine import CenterPoseEngine
from vendor import tao_utils as tao
from scipy.spatial.transform import Rotation

def shape_box(d,dep,K):
    # 그림용: 병 고정 크기 대신 CenterPose가 물체마다 예측한 상대 크기(obj_scale)로 PnP를 풀고,
    # 절대 크기는 depth로 정한다. 상대 박스의 중심 거리 |t|와 시선 방향 반두께 h에 대해
    # 실제 중심 거리 = 표면 거리 + k*h = k*|t|  ->  k = 표면 거리/(|t|-h)
    rel=np.asarray(d['obj_scale'],float)
    V=np.asarray(tao.Cuboid3d(rel).get_vertices(),float)
    px=np.asarray(d['kps_displacement_mean'],float).reshape(8,2)
    ok=np.isfinite(px).all(1)&(px>-5000).all(1)
    good,rv,tv=cv2.solvePnP(V[ok],px[ok],K,None,flags=cv2.SOLVEPNP_SQPNP)
    if not good: raise ValueError('PnP failed')
    rot=Rotation.from_rotvec(rv.ravel()); t=tv.ravel()
    q=K@t; u,v=int(round(q[0]/q[2])),int(round(q[1]/q[2]))
    patch=dep[max(0,v-2):v+3,max(0,u-2):u+3]; vals=patch[np.isfinite(patch)&(patch>0)]
    if not len(vals): raise ValueError('no depth at center')
    ray=t/np.linalg.norm(t); surf=float(np.median(vals))/ray[2]
    h=0.5*np.abs(rot.inv().apply(ray))@rel
    k=surf/(np.linalg.norm(t)-h)
    return dict(rel_scale=rel.tolist(),size=(k*rel).tolist(),center=(k*t).tolist(),rotation_xyzw=rot.as_quat().tolist(),
                corners_obj=(k*V).tolist(),corners_cam=(rot.apply(k*V)+k*t).tolist())
cfg=yaml.safe_load(open('/opt/centerpose/config/engine.yaml'))
class Cam:
    def __init__(s,K): s.K=np.array(K)
    def fx(s): return s.K[0,0]
    def fy(s): return s.K[1,1]
    def cx(s): return s.K[0,2]
    def cy(s): return s.K[1,2]
    def project_3d_to_pixel(s,p): q=s.K@np.asarray(p); return q[0]/q[2],q[1]/q[2]
    def project_pixel_to_3d_ray(s,uv): r=np.array([(uv[0]-s.cx())/s.fx(),(uv[1]-s.cy())/s.fy(),1.0]); return r/np.linalg.norm(r)
res={}
for thr in (cfg['threshold'],0.01):
    c=dict(cfg,threshold=thr); e=CenterPoseEngine(c)
    for n in ['upright','bowl','mug','bag','lying']:
        img=cv2.imread(f'/data/{n}_rgb.png')  # 서버와 같은 bgr8 입력
        meta=json.load(open(f'/data/{n}_meta.json')); dep=np.load(f'/data/{n}_depth.npy')
        dets=e.detect(img); out=[]
        for d in sorted(dets,key=lambda d:-d['score']):
            r=dict(score=float(d['score']),bbox=np.asarray(d['bbox']).tolist(),keypoints=np.asarray(d['kps_displacement_mean']).reshape(8,2).tolist())
            try:
                center,size,det=e.estimate(d,dep,Cam(meta['K'])); r.update(det,center=center.tolist())
            except Exception as ex: r['estimate_error']=str(ex)
            try: r['shape_box']=shape_box(d,dep,np.array(meta['K']))
            except Exception as ex: r['shape_box_error']=str(ex)
            out.append(r)
        res.setdefault(n,{})[str(thr)]=out
        print(n,thr,[round(o['score'],3) for o in out][:5],flush=True)
json.dump(res,open('/data/infer.json','w'))
