"""Editable English architecture diagram transcribed from the original project diagram."""
from pathlib import Path
from html import escape
ROOT=Path(__file__).resolve().parents[2]
W,H=1540,1010
out=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" font-family="Arial, sans-serif"><rect width="100%" height="100%" fill="white"/><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10" fill="#64748b"/></marker></defs>']
def text(x,y,s,size=15,bold=False,color='#334155'):
 for i,l in enumerate(s.split('\n')):out.append(f'<text x="{x}" y="{y+i*(size+5)}" text-anchor="middle" font-size="{size}" font-weight="{700 if bold else 400}" fill="{color}">{escape(l)}</text>')
def box(x,y,w,h,label,color='#94a3b8',fill='#f8fafc',size=15):
 out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="9" stroke="{color}" fill="{fill}"/>');text(x+w/2,y+h/2-(len(label.split('\n'))-1)*(size+5)/2+5,label,size)
def group(x,y,w,h,name,color):
 out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="18" fill="none" stroke="{color}" stroke-width="2" stroke-dasharray="9 6"/>');text(x+w/2,y+27,name,18,True,color)
def arrow(points,label='',lx=0,ly=0):
 out.append(f'<polyline points="{points}" fill="none" stroke="#64748b" stroke-width="1.5" marker-end="url(#arrow)"/>')
 if label:text(lx,ly,label,12)
group(20,350,400,530,'ai_worker','#d97706');group(550,20,440,860,'cyclo_intelligence','#2563eb');group(1120,20,400,730,'grasp_server','#65a30d')
box(40,65,360,95,'Cyclo Intelligence UI\nClick image / Start / Cancel',size=17)
box(585,65,370,60,'supervisor_api')
box(585,180,370,550,'',fill='white');text(770,210,'/auto_recorder_node',16,True)
steps=['1. Preprocess ROI → grasp candidates','2. Start recording','3. Move both arms to saved pose 3','4. Move to pregrasp pose','5. Move to grasp pose','6. Close gripper','7. Move to saved pose 4','8. Stop recording and save']
for i,s in enumerate(steps):
 y=240+i*48;box(605,y,330,34,s,size=14)
 if i<7:arrow(f'770,{y+34} 770,{y+48}')
box(615,655,310,45,'Cancel task / Keep model loaded','#e5b2b2','#fff1f2',14)
box(575,790,175,55,'/orchestrator');box(785,790,185,55,'/cyclo_data\nSensors + commands',size=14)
box(50,415,340,80,'/ai_worker_movel_controller\ncontroller_type:=movel')
text(220,395,'cyclo_control / cyclo_motion_controller_ros',13)
box(50,560,340,85,'/leader/joint_trajectory_command_broadcaster\nSaved poses / JointTrajectory',size=13)
text(220,535,'Loaded by /leader/controller_manager',13)
box(50,745,340,80,'ros2_control_node\n/arm_l_controller · /arm_r_controller',size=14)
box(55,920,150,60,'Real robot');box(235,920,150,60,'Isaac Lab')
box(1145,80,350,230,'',fill='white');text(1320,107,'GraspServer · main.py',17,True);text(1320,132,'One Docker container / One Python process',12)
for i,s in enumerate(['1. Request / Check readiness','2. BUSY / Single inference','3. Call engine / Send response']):
 y=157+45*i;box(1170,y,300,30,s,size=14)
 if i<2:arrow(f'1320,{y+30} 1320,{y+45}')
box(1145,365,350,340,'',fill='white');text(1320,395,'GraspEngine · engine.py',17,True);text(1320,420,'Same Python process',13)
for i,s in enumerate(['1. Load and retain model','2. ROI point cloud → XYZ','3. Sample and convert inputs','4. GSNet CUDA inference','5. Collision filtering / NMS\nSort scores / Return candidates']):
 y=440+i*48;box(1170,y,300,38 if i<4 else 58,s,size=13)
 if i<4:arrow(f'1320,{y+38} 1320,{y+48}')
arrow('400,95 585,95','Node ON / OFF',492,80)
arrow('220,160 220,220 530,220 530,257 605,257','/auto_pick/execute',385,205)
arrow('770,125 770,180','Node start / stop',850,157)
arrow('955,95 1145,95','Container start / stop',1050,78)
arrow('935,257 1080,257 1080,190 1145,190','/grasp/generate',1040,235)
arrow('1145,280 1100,280 1100,280 955,280','Candidates + scores',1040,301)
arrow('1495,650 1505,650 1505,260 1495,260')
arrow('1320,310 1320,365','engine.generate(cloud)',1402,340)
arrow('605,401 470,401 470,455 390,455','Pregrasp / Grasp\n/l_goal_move · /r_goal_move',480,365)
arrow('605,449 470,449')
arrow('605,545 510,545')
arrow('935,593 975,593')
arrow('605,353 510,353 510,585 390,585','Saved pose 3 / 4',480,615)
arrow('605,497 530,497 530,785 390,785','Gripper joint commands',450,727)
arrow('50,455 35,455 35,785 50,785')
arrow('220,645 220,745','JointTrajectory',290,697)
arrow('220,825 220,900 130,900 130,920');arrow('220,900 310,900 310,920')
arrow('935,305 975,305 975,760 662,760 662,790','START_RECORD / STOP',854,745)
arrow('750,818 785,818');arrow('615,677 565,677 565,762 620,762 620,790','Status',600,756)
out.append('</svg>');(ROOT/'site/src/assets/diagrams/ai-worker-auto-record-architecture.svg').write_text('\n'.join(out))
