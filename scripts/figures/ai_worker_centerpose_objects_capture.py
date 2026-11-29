import sys, runpy, json, os
sys.argv=['bringup.py','--task','Cyclo-Real-Showroom-FFW-SG2-v0','--bridge','none','--enable_cameras','--headless','--showroom_profile','/tmp/groot_fixed40_showroom.yaml']
m=runpy.run_path('/workspace/cyclo_lab/scripts/sim2real/bringup.py',run_name='probe')
import torch, numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation as R
from pxr import UsdLux, UsdGeom, UsdShade, UsdPhysics, Sdf, Gf, Vt, Usd
from isaacsim.core.utils.stage import get_current_stage
env=m['gym'].make(m['args_cli'].task,cfg=m['_configure_environment']()).unwrapped
env.reset()
scenes=json.load(open('/workspace/cyclo_lab/scripts/tools/fixed40_capture/scenes.json'))
stage=get_current_stage()
out='/tmp/cp_obj'; os.makedirs(out,exist_ok=True)
ONLY=[x for x in os.environ.get('CAPTURE_ONLY','').split(',') if x]   # 예: CAPTURE_ONLY=can,chestnut
base=env.scene.get_state(is_relative=False)
def decode(v,t):
    if isinstance(t,dict): return {k:decode(v[k],t[k]) for k in t}
    return torch.as_tensor(v,device=t.device,dtype=t.dtype)
bottle=env.scene['pick_bottle_00']
bprim=[p for p in stage.Traverse() if p.GetPath().pathString.endswith('/pick_bottle_00')][0]
print('BOTTLE PRIM',bprim.GetPath(),flush=True)
lb=UsdGeom.BBoxCache(Usd.TimeCode.Default(),['default','render']).ComputeUntransformedBound(bprim).ComputeAlignedRange()
lo,hi=np.array(lb.GetMin()),np.array(lb.GetMax()); print('LOCAL BBOX',lo,hi,flush=True)
corners=np.array([[a,b,c] for a in (lo[0],hi[0]) for b in (lo[1],hi[1]) for c in (lo[2],hi[2])])
snap=scenes['p35']['snapshot']; st=decode(snap['state'],base)
p0=np.array(scenes['p35']['reference']['objects']['pick_bottle']['pose'],float)  # x y z qw qx qy qz
q0=R.from_quat([p0[4],p0[5],p0[6],p0[3]])
table=p0[2]+q0.apply(corners)[:,2].min(); print('TABLE Z',table,flush=True)
# 흰 그릇: OBJ -> 시각 전용 Mesh
def add_bowl(xy,src='/tmp/bowl'):
    V=[];T=[];F=[]
    for l in open(src+'/model.obj'):
        s=l.split()
        if not s: continue
        if s[0]=='v': V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': T.append([float(x) for x in s[1:3]])
        elif s[0]=='f': F.append([tuple(int(i) if i else 0 for i in w.split('/')[:2]) for w in s[1:]])
    V=np.array(V);T=np.array(T)
    UsdGeom.Xform.Define(stage,'/World/bowl_vis')
    mesh=UsdGeom.Mesh.Define(stage,'/World/bowl_vis/mesh')
    mesh.CreatePointsAttr(Vt.Vec3fArray([Gf.Vec3f(*p) for p in V]))
    mesh.CreateFaceVertexCountsAttr([len(f) for f in F])
    mesh.CreateFaceVertexIndicesAttr([w[0]-1 for f in F for w in f])
    st_=UsdGeom.PrimvarsAPI(mesh).CreatePrimvar('st',Sdf.ValueTypeNames.TexCoord2fArray,UsdGeom.Tokens.faceVarying)
    st_.Set(Vt.Vec2fArray([Gf.Vec2f(*T[w[1]-1]) for f in F for w in f]))
    mesh.CreateSubdivisionSchemeAttr('none'); mesh.CreateDoubleSidedAttr(True)
    mat=UsdShade.Material.Define(stage,'/World/bowl_vis/mat')
    sh=UsdShade.Shader.Define(stage,'/World/bowl_vis/mat/pbr'); sh.CreateIdAttr('UsdPreviewSurface')
    tx=UsdShade.Shader.Define(stage,'/World/bowl_vis/mat/tex'); tx.CreateIdAttr('UsdUVTexture')
    tx.CreateInput('file',Sdf.ValueTypeNames.Asset).Set(src+'/tex1k.png')
    rd=UsdShade.Shader.Define(stage,'/World/bowl_vis/mat/st'); rd.CreateIdAttr('UsdPrimvarReader_float2')
    rd.CreateInput('varname',Sdf.ValueTypeNames.Token).Set('st')
    tx.CreateInput('st',Sdf.ValueTypeNames.Float2).ConnectToSource(rd.ConnectableAPI(),'result')
    sh.CreateInput('diffuseColor',Sdf.ValueTypeNames.Color3f).ConnectToSource(tx.ConnectableAPI(),'rgb')
    sh.CreateInput('roughness',Sdf.ValueTypeNames.Float).Set(0.4)
    mat.CreateSurfaceOutput().ConnectToSource(sh.ConnectableAPI(),'surface')
    UsdShade.MaterialBindingAPI.Apply(mesh.GetPrim()).Bind(mat)
    x=UsdGeom.Xformable(stage.GetPrimAtPath('/World/bowl_vis')); x.ClearXformOpOrder()
    x.AddTranslateOp().Set(Gf.Vec3d(xy[0],xy[1],table+0.0005))
def add_usb(xy):
    UsdGeom.Xform.Define(stage,'/World/bowl_vis')
    for nm,size,off,col in (('body',(0.018,0.045,0.009),(0,0,0.0045),(0.03,0.03,0.035)),('plug',(0.012,0.013,0.0045),(0,-0.029,0.0045),(0.75,0.75,0.78))):
        c=UsdGeom.Cube.Define(stage,f'/World/bowl_vis/{nm}'); c.CreateSizeAttr(1.0)
        x=UsdGeom.Xformable(c); x.AddTranslateOp().Set(Gf.Vec3d(*off)); x.AddScaleOp().Set(Gf.Vec3f(*size))
        c.CreateDisplayColorAttr([Gf.Vec3f(*col)])
    x=UsdGeom.Xformable(stage.GetPrimAtPath('/World/bowl_vis')); x.ClearXformOpOrder()
    x.AddTranslateOp().Set(Gf.Vec3d(xy[0],xy[1],table+0.0005))
def add_usd(xy,path,orient=(0.5,0.5,0.5,0.5)):
    # 쇼룸 에셋 USD를 시각 전용으로 참조: Y-up 봉지는 쇼룸과 같은 +90° X 회전 뒤 앞면이 카메라를 보게 Z +90°(기본값),
    # Z-up 커피캔은 orient로 따로 준다. 바닥을 테이블 높이에 맞춤
    outer=UsdGeom.Xform.Define(stage,'/World/bowl_vis'); rot=UsdGeom.Xform.Define(stage,'/World/bowl_vis/rot')
    rot.AddOrientOp().Set(Gf.Quatf(*orient))
    obj=stage.DefinePrim('/World/bowl_vis/rot/obj'); obj.GetReferences().AddReference(path)
    for q in Usd.PrimRange(obj):
        if q.HasAPI(UsdPhysics.RigidBodyAPI): UsdPhysics.RigidBodyAPI(q).CreateRigidBodyEnabledAttr(False)
    b=UsdGeom.BBoxCache(Usd.TimeCode.Default(),['default','render']).ComputeWorldBound(rot.GetPrim()).ComputeAlignedRange()
    lo_,hi_=np.array(b.GetMin()),np.array(b.GetMax())
    outer.AddTranslateOp().Set(Gf.Vec3d(xy[0]-(lo_[0]+hi_[0])/2,xy[1]-(lo_[1]+hi_[1])/2,table-lo_[2]+0.0005))
def capture(name,pose=None,bowl=False,orient=(0.5,0.5,0.5,0.5)):
    if ONLY and name not in ONLY: return
    env.scene.reset_to(st,is_relative=False)
    for path,val in snap['lighting'].items():
        p=stage.GetPrimAtPath(path)
        if p.IsValid(): UsdLux.LightAPI(p).GetIntensityAttr().Set(val)
    if pose is not None:
        bottle.write_root_pose_to_sim(torch.tensor([pose],device=bottle.device,dtype=torch.float32))
        bottle.write_root_velocity_to_sim(torch.zeros((1,6),device=bottle.device))
    stage.RemovePrim('/World/bowl_vis')
    if bowl=='usb': add_usb(p0[:2])
    elif bowl and bowl.endswith('.usd'): add_usd(p0[:2],bowl,orient)
    elif bowl: add_bowl(p0[:2],bowl)
    env.scene.write_data_to_sim()
    env.sim.step(render=True); env.scene.update(env.sim.get_physics_dt())
    env.scene.reset_to(st,is_relative=False)
    if pose is not None:
        bottle.write_root_pose_to_sim(torch.tensor([pose],device=bottle.device,dtype=torch.float32))
        bottle.write_root_velocity_to_sim(torch.zeros((1,6),device=bottle.device))
    env.scene.write_data_to_sim()
    for _ in range(120 if bowl else 30): env.sim.render()
    cam=env.scene.sensors['cam_head']; cam.update(0,force_recompute=True)
    rgb=cam.data.output['rgb'][0].cpu().numpy()[:,:,:3]
    dep=cam.data.output['distance_to_image_plane'][0].cpu().numpy().squeeze()
    K=cam.data.intrinsic_matrices[0].cpu().numpy()
    Image.fromarray(rgb).save(f'{out}/{name}_rgb.png'); np.save(f'{out}/{name}_depth.npy',dep)
    json.dump(dict(K=K.tolist(),pos_w=cam.data.pos_w[0].tolist(),quat_w_ros=cam.data.quat_w_ros[0].tolist(),
        bottle=bottle.data.root_pose_w[0].tolist(),table=float(table),local_bbox=[lo.tolist(),hi.tolist()]),open(f'{out}/{name}_meta.json','w'))
    print('CAPTURED',name,flush=True)
# 누운 병: 병 길이축을 월드 y축(카메라 시선과 수직)으로 눕히고 바닥을 테이블에 맞춘다
ql=R.from_euler('x',90,degrees=True)*q0
zl=table-ql.apply(corners)[:,2].min()
qx,qy,qz,qw=ql.as_quat()
capture('lying',[p0[0],p0[1],zl,qw,qx,qy,qz])
# 그릇: 병은 테이블 밖으로 치우고 같은 자리에 그릇
capture('upright')
hide=[p0[0],p0[1]+3.0,-2.0,p0[3],p0[4],p0[5],p0[6]]
capture('bowl',hide,bowl='/tmp/bowl')
capture('mug',hide,bowl='/tmp/mug')
obj='/workspace/cyclo_lab/source/cyclo_lab/data/object'
capture('bag',hide,bowl=f'{obj}/peanut_mix_bag.usd')
capture('chestnut',hide,bowl=f'{obj}/roasted_chestnut_bag.usd')
capture('jelly',hide,bowl=f'{obj}/jelly_bag.usd')
cz=R.from_euler('z',float(os.environ.get('CAN_YAW','0')),degrees=True).as_quat()   # Z-up 원통, 앞면 방향만 Z축 회전
capture('can',hide,bowl=f'{obj}/beverages/TOP_The_Black_275ml.usd',orient=(cz[3],cz[0],cz[1],cz[2]))
env.close(); m['simulation_app'].close()
