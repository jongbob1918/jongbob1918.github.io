"""손목(7번) 관절 100 Hz 명령: 평활화 OFF/ON, 같은 위치·회차의 GraspNet 정책 시도 한 쌍.

데이터 추출: cyclo_intelligence/docker/workspace/savgol100_comparison_20261206/jerk/wrist_series.py
(rosbag의 joint_trajectory 명령, 7번 관절 jerk가 조건별 중앙값에 가장 가까운 OFF/ON 쌍)
"""
import json
from io import BytesIO
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from matplotlib import font_manager
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'assets/data/ai-worker-savgol-wrist.json'
IMAGE = ROOT / 'assets/images/ai-worker-savgol-wrist.webp'
COLOR = {'OFF': '#d1495b', 'ON': '#2b5c9e'}
LABEL = {'OFF': 'Smoothing OFF', 'ON': 'Smoothing ON'}
ZOOMS = [('Approach before grasp', 5.0, 7.3), ('Holding after return', 18.0, 21.0)]
INK, MUTED, GRID = '#1f2937', '#4b5563', '#e5e7eb'

d = json.loads(DATA.read_text())
for weight in ('Regular', 'Bold'):
    font_manager.fontManager.addfont(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc')
plt.rcParams.update({'font.family': 'Noto Sans CJK JP', 'font.size': 12, 'axes.edgecolor': GRID,
                     'xtick.color': MUTED, 'ytick.color': MUTED, 'axes.labelcolor': MUTED})

fig = plt.figure(figsize=(11, 7.2))
grid = fig.add_gridspec(2, 2, height_ratios=[1, 1.15], hspace=0.38, wspace=0.18)
top = fig.add_subplot(grid[0, :])
zooms = [fig.add_subplot(grid[1, i]) for i in range(2)]


def style(ax):
    ax.grid(axis='y', color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    for side in ('top', 'right'):
        ax.spines[side].set_visible(False)


for mode in ('OFF', 'ON'):
    q = np.array(d[mode]['joint7_deg'])
    t = np.arange(len(q)) * d['dt_s']
    top.plot(t, q, color=COLOR[mode], linewidth=1.6, label=LABEL[mode])
    for ax, (_, a, b) in zip(zooms, ZOOMS):
        s = (t >= a) & (t <= b)
        ax.plot(t[s], q[s], color=COLOR[mode], linewidth=1.6)
        ax.plot(t[s], q[s], 'o', color=COLOR[mode], markersize=2.2, markeredgewidth=0)

for name, a, b in ZOOMS:
    top.axvspan(a, b, color='#f3f4f6', zorder=0)
    top.text((a + b) / 2, 92, name, ha='center', va='bottom', fontsize=10.5, color=MUTED)
top.set_xlim(0, 30)
top.set_ylim(-55, 105)
top.set_xlabel('Time (s)')
top.set_ylabel('Wrist joint 7 command (°)')
top.legend(loc='lower right', frameon=False, fontsize=11, labelcolor=INK)
style(top)

for ax, (name, a, b) in zip(zooms, ZOOMS):
    ax.set_xlim(a, b)
    ax.set_xlabel(f'Time (s) — {name.lower()}')
    style(ax)
zooms[0].set_ylabel('Wrist joint 7 command (°)')

buffer = BytesIO()
fig.savefig(buffer, format='png', dpi=170, facecolor='#fafafa', bbox_inches='tight', pad_inches=0.25)
Image.open(buffer).save(IMAGE, 'WEBP', quality=88, method=6)
print(IMAGE)
