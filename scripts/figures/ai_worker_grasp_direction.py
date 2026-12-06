"""히트맵 1~7 위치의 파지 자세: 행 = 위치, 열 = (CenterPose, GraspNet) × (정면 45°, 평면, 사선).

초록 = IK 성공(수집 로그의 실제 성공 파지).
빨강 = IK 실패(같은 파지점·방향을 관절 한계 안에서 전역 탐색해도 닿지 않는 자세;
       CenterPose 5~7은 병 위치로 맞춘 수평 목표, MoveIt 20회도 실패).
좌표: arm_base_link (x 앞, y 왼쪽, z 위). 모든 그림은 직교 투영.
"""
import json
from pathlib import Path
EVIDENCE=Path('/home/jm0623/dev_ws/sw_jongbob_secret_repo/outputs/ik_direction_check_20261126')
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.patches import Polygon
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation as Rot

font_manager.fontManager.addfont('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc')
font_manager.fontManager.addfont('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
plt.rcParams['font.family'] = 'Noto Sans CJK JP'

A = '/home/jm0623/dev_ws/sw_jongbob_secret_repo/cyclo_intelligence/docker/workspace/automatic_collection'
d = json.load(open(f"{A}/paired_ab_20261116_fixed40_continuation/results.json"))
d += [x for x in json.load(open(f"{A}/paired_ab_20261116_224522_3f67ef0c/results.json")) if x.get('attempt')]
reach = {(r['pos'], r['case']): r for f in ('viz_gn_reach.json', 'viz_gn_reach_2.json') for r in json.load(open(EVIDENCE/f))}
gn_cases = {(c['pos'], c['case']): c for f in ('viz_gn_cases.json', 'viz_gn_cases_2.json') for c in json.load(open(EVIDENCE/f))}
cp_synth = {c['pos']: c for c in json.load(open(EVIDENCE/'cases.json')) if c['case'] == 'CP_synth'}
QT = Rot.from_euler('y', -np.pi / 2)
BG, PANEL, GRID, TXT, SUB = '#2b2b2b', '#303030', '#4a4a4a', '#f1f5f9', '#cbd5e1'
GREEN, RED = '#22c55e', '#ef4444'
LINE_ALPHA = 0.7
BOTTLE_R, BOTTLE_H = 0.034, 0.22
FINGER, WIDTH, TAIL = 0.035, 0.045, 0.20
FLOOR = -BOTTLE_H / 2
POS = [('p00', '1'), ('p10', '2'), ('p11', '3'), ('p13', '4'), ('p06', '5'), ('p07', '6'), ('p12', '7')]


def camera(elev, azim):
    e, a = np.radians(elev), np.radians(azim)
    v = np.array([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e)])  # 대상→카메라
    right = np.cross([0, 0, 1], v)
    right /= np.linalg.norm(right)
    return right, np.cross(v, right)


VIEWS = [('Front 45°', camera(45, 180)),
         ('Oblique', camera(22, -150))]


def successes(cond, pos):
    out = []
    for x in d:
        if x['attempt'].get('success') and x['trial']['condition'] == cond and x['trial']['position'] == pos:
            s = x['attempt']['selected_target']['grasp']['pose']
            p, o = s['position'], s['orientation']
            out.append((np.array([p['x'], p['y'], p['z']]), [o['x'], o['y'], o['z'], o['w']]))
    return out


def unique(poses, tol=0.002):
    out = []
    for p, q in poses:
        if not any(np.linalg.norm(p - p2) < tol and
                   (Rot.from_quat(q) * Rot.from_quat(q2).inv()).magnitude() < np.radians(0.5) for p2, q2 in out):
            out.append((p, q))
    return out


def counts(pos):
    c = {'graspnet': 0, 'centerpose': 0}
    for x in d:
        if x['trial']['position'] == pos:
            c[x['trial']['condition']] += bool(x['attempt'].get('success'))
    return c


def draw_panel(ax, cam, c, poses):
    right, up = cam
    P2 = lambda p: (np.atleast_2d(p) @ right, np.atleast_2d(p) @ up)
    ax.set_facecolor(PANEL)
    for v in np.arange(-0.25, 0.101, 0.05):                            # 바닥 격자 5 cm
        ax.plot(*P2(np.array([[v, -0.12, FLOOR], [v, 0.12, FLOOR]])), color=GRID, lw=0.7, zorder=0)
    for v in np.arange(-0.10, 0.101, 0.05):
        ax.plot(*P2(np.array([[-0.25, v, FLOOR], [0.10, v, FLOOR]])), color=GRID, lw=0.7, zorder=0)
    th = np.linspace(0, 2 * np.pi, 72)
    ring = lambda z: np.c_[BOTTLE_R * np.cos(th), BOTTLE_R * np.sin(th), np.full_like(th, z)]
    bot, top = P2(ring(FLOOR)), P2(ring(-FLOOR))
    pts = np.c_[np.r_[bot[0], top[0]], np.r_[bot[1], top[1]]]
    ax.add_patch(Polygon(pts[ConvexHull(pts).vertices], closed=True, facecolor='#93c5fd', alpha=0.2,
                         edgecolor='#bfdbfe', lw=0.9, zorder=1))
    ax.plot(*top, color='#bfdbfe', lw=0.9, alpha=0.8, zorder=1)
    for grasp, quat, color in poses:
        r = Rot.from_quat(quat) * QT.inv()
        a, y = r.apply([1, 0, 0]), r.apply([0, 1, 0])
        palm = grasp - a * FINGER
        u = np.array([grasp + a * FINGER + y * WIDTH, palm + y * WIDTH, palm - y * WIDTH,
                      grasp + a * FINGER - y * WIDTH]) - c
        ax.plot(*P2(u), color=color, lw=4.5, alpha=LINE_ALPHA, solid_capstyle='round',
                solid_joinstyle='round', zorder=4)
        ax.plot(*P2(np.array([palm, palm - a * TAIL]) - c), color=color, lw=2.4, alpha=LINE_ALPHA,
                solid_capstyle='round', zorder=3)
    lim = np.r_[ring(FLOOR), ring(-FLOOR), [[-FINGER - TAIL, 0, 0], [0, 0.07, 0], [0, -0.07, 0], [0.06, 0, 0]]]
    xs, ys = P2(lim)
    ax.set_xlim(xs.min() - 0.025, xs.max() + 0.025)
    ax.set_ylim(ys.min() - 0.035, ys.max() + 0.02)
    ax.set_aspect('equal')
    ax.set_xticks([]); ax.set_yticks([])
    for sp in ax.spines.values():
        sp.set_color('#444')


ROW_H = 3.1
H = ROW_H * 4 + 1.3
fig, axes = plt.subplots(4, 8, figsize=(25, H), facecolor=BG,
                         gridspec_kw={'width_ratios': [0.9, 1.25, 0.9, 1.25] * 2})
plt.subplots_adjust(left=0.07, right=0.995, top=1 - 1.05 / H, bottom=0.1 / H, wspace=0.05, hspace=0.06)
for idx, (pos, mark) in enumerate(POS):
    row, offset = idx % 4, (idx // 4) * 4
    cp, gn = successes('centerpose', pos), successes('graspnet', pos)
    c = np.mean([p for p, _ in cp], axis=0) if cp else np.array(cp_synth[pos]['grasp'])
    cp_poses = [(p, q, GREEN) for p, q in unique(cp)] or \
               [(np.array(cp_synth[pos]['grasp']), cp_synth[pos]['quat'], RED)]
    gn_poses = [(np.array(gn_cases[(pos, k)]['grasp']), gn_cases[(pos, k)]['quat'], RED) for k in 'ABC'
                if not all(reach[(pos, k)][s]['reachable'] for s in ('pregrasp', 'grasp', 'lift'))]
    gn_poses += [(p, q, GREEN) for p, q in unique(gn)]
    for g, poses in enumerate((cp_poses, gn_poses)):
        for v, (vname, cam) in enumerate(VIEWS):
            ax = axes[row, offset + g * 2 + v]
            draw_panel(ax, cam, c, poses)
            if row == 0:
                ax.set_title(vname, color=SUB, fontsize=12.5, pad=6)
    box = axes[row, offset].get_position()
    yc, h = (box.y0 + box.y1) / 2, box.y1 - box.y0
    fig.text(0.035 if offset == 0 else 0.535, yc, mark, color=RED, fontsize=26, fontweight='bold', ha='center', va='center')
for offset in (0,4):
    for g,name in enumerate(('CenterPose','GraspNet')):
        b0,b1=axes[0,offset+g*2].get_position(),axes[0,offset+g*2+1].get_position()
        fig.text((b0.x0+b1.x1)/2,1-0.62/H,name,color=TXT,fontsize=16,ha='center')
for ax in axes[3,4:]:ax.set_visible(False)
fig.text(.5,1-.25/H,'Green: IK solved    Red: IK failed',ha='center',color=TXT,fontsize=15)
from pathlib import Path
from io import BytesIO
from PIL import Image
buffer=BytesIO();fig.savefig(buffer,format='png',dpi=110,facecolor=BG)
Image.open(buffer).save(Path(__file__).resolve().parents[2]/'assets/images/ai-worker-grasp-direction-reach.webp','WEBP',quality=92)
