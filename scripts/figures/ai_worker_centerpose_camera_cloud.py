# 0) Isaac Lab(cyclo_lab 컨테이너)에서 저장된 장면 스냅샷으로 RGB·depth 재렌더링 -> cp_viz/
#    docker exec cyclo_lab bash -lc "unset DISPLAY; PYNPUT_BACKEND=dummy /workspace/cyclo_lab/third_party/IsaacLab/isaaclab.sh -p /tmp/cp_cap.py"
# import sys, runpy, json, os
# sys.argv=['bringup.py','--task','Cyclo-Real-Showroom-FFW-SG2-v0','--bridge','none','--enable_cameras','--headless','--showroom_profile','/tmp/groot_fixed40_showroom.yaml']
# m=runpy.run_path('/workspace/cyclo_lab/scripts/sim2real/bringup.py',run_name='probe')
# import torch, numpy as np
# from PIL import Image
# env=m['gym'].make(m['args_cli'].task,cfg=m['_configure_environment']()).unwrapped
# env.reset()
# scenes=json.load(open('/workspace/cyclo_lab/scripts/tools/fixed40_capture/scenes.json'))
# from isaacsim.core.utils.stage import get_current_stage
# from pxr import UsdLux
# stage=get_current_stage()
# out='/tmp/cp_viz'; os.makedirs(out,exist_ok=True)
# base=env.scene.get_state(is_relative=False)
# def decode(v,t):
#     if isinstance(t,dict): return {k:decode(v[k],t[k]) for k in t}
#     return torch.as_tensor(v,device=t.device,dtype=t.dtype)
# for pos in sys.stdin.read().split() if False else ['p35','p07']:
#     snap=scenes[pos]['snapshot']
#     st=decode(snap['state'],base)
#     env.scene.reset_to(st,is_relative=False)
#     for path,val in snap['lighting'].items():
#         p=stage.GetPrimAtPath(path)
#         if p.IsValid(): UsdLux.LightAPI(p).GetIntensityAttr().Set(val)
#     env.scene.write_data_to_sim()
#     env.sim.step(render=True); env.scene.update(env.sim.get_physics_dt())
#     env.scene.reset_to(st,is_relative=False); env.scene.write_data_to_sim()
#     for _ in range(30): env.sim.render()
#     cam=env.scene.sensors['cam_head']; cam.update(0,force_recompute=True)
#     rgb=cam.data.output['rgb'][0].cpu().numpy()[:,:,:3]
#     dep=cam.data.output['distance_to_image_plane'][0].cpu().numpy().squeeze()
#     K=cam.data.intrinsic_matrices[0].cpu().numpy()
#     Image.fromarray(rgb).save(f'{out}/{pos}_rgb.png'); np.save(f'{out}/{pos}_depth.npy',dep)
#     json.dump(dict(K=K.tolist(),pos_w=cam.data.pos_w[0].tolist(),quat_w_ros=cam.data.quat_w_ros[0].tolist(),
#         bottle=env.scene['pick_bottle_00'].data.root_pose_w[0].tolist() if 'pick_bottle_00' in env.scene.keys() else None),open(f'{out}/{pos}_meta.json','w'))
#     print('CAPTURED',pos,rgb.shape,dep.shape,K.tolist(),flush=True)
# env.close(); m['simulation_app'].close()

# 1) CenterPose 398회 기울기 계산 (cp_rows.json)
# import json, glob, os, numpy as np, yaml
# from scipy.spatial.transform import Rotation as R
# root='/home/jm0623/dev_ws/sw_jongbob_secret_repo/cyclo_intelligence/docker/workspace/automatic_collection/paired_ab_20261116_fixed40_continuation'
# rows=[]
# for d in sorted(glob.glob(root+'/[0-9]*')):
#     try: t=yaml.safe_load(open(d+'/trial.yaml'))
#     except Exception: continue
#     if t.get('condition')!='centerpose': continue
#     f=d+'/candidate_audit.jsonl'
#     if not os.path.exists(f): continue
#     for line in open(f):
#         a=json.loads(line); 
#         try: m=json.loads(a['message']); det=m['details']
#         except Exception: continue
#         if 'rotation_xyzw' not in det or 'grasp_quaternion' not in det: continue
#         up=R.from_quat(det['grasp_quaternion']).apply([0,0,1])
#         ax=R.from_quat(det['rotation_xyzw']).apply([0,1,0])
#         tilt=np.degrees(np.arccos(abs(ax@up)))
#         rows.append(dict(dir=os.path.basename(d),pos=t['position'],xy=t['fixed_layout']['xy'],tilt=tilt,score=det['score']))
#         break
# json.dump(rows,open('cp_rows.json','w'))
# print(len(rows))
# import collections
# by=collections.defaultdict(list)
# for r in rows: by[r['pos']].append(r['tilt'])
# for p in sorted(by): print(p, len(by[p]), round(np.median(by[p]),1))

# 2) 행마다 [Head camera | 컬러 포인트클라우드] 그림
import json, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from PIL import Image
from scipy.spatial.transform import Rotation as R
fm.fontManager.addfont('/usr/share/fonts/truetype/nanum/NanumSquareRoundB.ttf')
plt.rcParams['font.family']=['NanumSquareRound']
root='/home/jm0623/dev_ws/sw_jongbob_secret_repo/cyclo_intelligence/docker/workspace/automatic_collection/paired_ab_20261116_fixed40_continuation'
sc=json.load(open('/home/jm0623/dev_ws/cyclo_lab/scripts/tools/fixed40_capture/scenes.json'))
# 위치별 10회 중 기울기 중앙값에 해당하는 시도(index.py의 cp_rows.json 기준)
cases=[('p35','466','Near center'),('p07','490','Far edge')]
fig=plt.figure(figsize=(12,7.4),dpi=160)
gs=fig.add_gridspec(2,2,width_ratios=[1.6,1],wspace=0.02,hspace=0.18)
for k,(pos,trial,title) in enumerate(cases):
    det=json.loads(json.loads(open(f'{root}/{trial}/candidate_audit.jsonl').readline())['message'])['details']
    ic=sc[pos]['reference']['initial_camera']; w,x,y,z=ic['quaternion_wxyz']
    Rwc=R.from_quat([x,y,z,w]); tc=np.array(ic['position']); K=np.array(ic['intrinsic'])
    ro=R.from_quat(det['rotation_xyzw']); t=np.array(det['raw_position']); s=np.array(det['raw_size'])
    up=R.from_quat(det['grasp_quaternion']).apply([0,0,1])
    tilt=np.degrees(np.arccos(abs(ro.apply([0,1,0])@up)))
    L=0.13; axes3=((ro.apply([L*.6,0,0]),'#ff3b3b'),(ro.apply([0,L,0]),'#22c022'),(ro.apply([0,0,L*.6]),'#3b8bff'))
    # 왼쪽: 실험 당시 머리 카메라 전체 화면 + CenterPose 박스(키포인트)·자세 축
    ax=fig.add_subplot(gs[k,0])
    img=np.asarray(Image.open(f'{root}/{trial}/006_EXECUTING.png').convert('RGB'))
    kp=np.array(det['keypoints']); ax.imshow(img)
    proj=lambda p:(K@p)[:2]/(K@p)[2]
    for i in range(8):
        for b in (1,2,4):
            j=i^b
            if j>i: ax.plot(*kp[[i,j]].T,color='#ff7a1a',lw=1.3)
    c=proj(t)
    for v,col in axes3:
        e=proj(t+v); ax.plot([c[0],e[0]],[c[1],e[1]],color=col,lw=2.2,solid_capstyle='round')
    ax.set_xlim(0,1280); ax.set_ylim(720,0); ax.axis('off')
    ax.set_title(title, loc='left', fontsize=12, color='#444')
    # 오른쪽: 재렌더링 depth 컬러 포인트클라우드 + depth 보정 없는 PnP 박스
    d=np.load(f'cp_viz/{pos}_depth.npy'); rgb=np.asarray(Image.open(f'cp_viz/{pos}_rgb.png').convert('RGB'))/255
    v,u=np.mgrid[0:720,0:1280]
    Pw=Rwc.apply(np.stack([(u-K[0,2])/K[0,0]*d,(v-K[1,2])/K[1,1]*d,d],-1).reshape(-1,3))+tc; C=rgb.reshape(-1,3)
    bp=np.array(sc[pos]['reference']['objects']['pick_bottle']['pose'][:3])
    Cw=Rwc.apply(ro.apply(np.array([[a,b_,c_] for a in(-1,1) for b_ in(-1,1) for c_ in(-1,1)])*s/2)+t)+tc; cw=Rwc.apply(t)+tc
    allp=np.r_[Cw,bp[None]+[0,0,-0.1],bp[None]+[0,0,0.12]]
    c0=(allp.max(0)+allp.min(0))/2; r=(allp.max(0)-allp.min(0)).max()/2+0.03
    h,e=np.histogram(Pw[np.hypot(Pw[:,0]-bp[0],Pw[:,1]-bp[1])<0.3,2],bins=400); tz=e[h.argmax()]+0.002
    near=np.hypot(Pw[:,0]-bp[0],Pw[:,1]-bp[1])<0.06
    mm=(np.abs(Pw-c0)<r).all(1)&(((Pw[:,2]<tz+0.01)&(Pw[:,2]>tz-0.03))|(near&(Pw[:,2]>tz)))
    f3=plt.figure(figsize=(6,6),dpi=220); a3=f3.add_subplot(111,projection='3d')
    a3.scatter(*Pw[mm].T,c=C[mm],s=0.6,linewidths=0,depthshade=False)
    for i in range(8):
        for b in (1,2,4):
            j=i^b
            if j>i: a3.plot(*Cw[[i,j]].T,color='#ff7a1a',lw=1.5)
    for vec,col in axes3:
        e3=Rwc.apply(t+vec)+tc; a3.plot(*np.c_[cw,e3],color=col,lw=2.4)
    hax=Rwc.apply(ro.apply([0,1,0])); hd=hax[:2]/np.linalg.norm(hax[:2])
    a3.view_init(elev=8,azim=np.degrees(np.arctan2(hd[1],hd[0]))+90)
    a3.set_xlim(c0[0]-r,c0[0]+r); a3.set_ylim(c0[1]-r,c0[1]+r); a3.set_zlim(c0[2]-r,c0[2]+r)
    a3.set_box_aspect((1,1,1),zoom=1.25); a3.set_axis_off()
    import io; buf=io.BytesIO(); f3.savefig(buf,format='png',facecolor='white',dpi=220); plt.close(f3)
    im=Image.open(buf).convert('RGB'); arr=np.asarray(im); ys,xs=np.where(arr.min(2)<245)
    im=im.crop((xs.min()-20,ys.min()-20,xs.max()+20,ys.max()+20))
    ar=fig.add_subplot(gs[k,1]); ar.imshow(im); ar.axis('off')
for a_,txt in ((fig.axes[0],'Head camera'),(fig.axes[1],'Estimated pose')):
    p=a_.get_position(); fig.text((p.x0+p.x1)/2,0.955,txt,ha='center',va='bottom',fontsize=12,color='#444')
from pathlib import Path
buffer = io.BytesIO()
fig.savefig(buffer, format='png', facecolor='white', bbox_inches='tight', pad_inches=0.08)
Image.open(buffer).convert('RGB').save(Path(__file__).resolve().parents[2] / 'assets/images/ai-worker-centerpose-camera-cloud.webp', 'WEBP', quality=92)
