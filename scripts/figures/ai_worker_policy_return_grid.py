"""Plot the two 100 Hz, Savitzky–Golay OFF policies from audited return-score data."""
import json
from io import BytesIO
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.patheffects as pe
import matplotlib.pyplot as plt
import numpy as np
from matplotlib import font_manager
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.patches import Rectangle
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'assets/data/ai-worker-policy-return-grid.json'
SOURCE = ROOT / 'assets/images/ai-worker-fixed40-locations.webp'
IMAGE = ROOT / 'assets/images/ai-worker-policy-return-grid.webp'

# 병 영역(지울 범위)과 칸 배치 [px, 원본 1600×1200 기준]
ERASE = (458, 1140, 426, 774)
COL0, COL_PITCH = 510.0, 82.4
ROW0, ROW_PITCH = 478.0, 59.5
CROP = (300, 250, 1310, 1150)


def table_background():
    a = np.asarray(Image.open(SOURCE).convert('RGB')).astype(float)
    x0, x1, y0, y1 = ERASE
    left = a[y0:y1, x0 - 8:x0].mean(1)
    right = a[y0:y1, x1:x1 + 8].mean(1)
    t = np.linspace(0, 1, x1 - x0)[None, :, None]
    a[y0:y1, x0:x1] = left[:, None] * (1 - t) + right[:, None] * t
    l, top, r, bottom = CROP
    return a.clip(0, 255).astype('uint8')[top:bottom, l:r]


d = json.loads(DATA.read_text())
for weight in ('Regular', 'Bold'):
    font_manager.fontManager.addfont(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc')
plt.rcParams.update({'font.family': 'Noto Sans CJK JP', 'font.size': 12})
cmap = LinearSegmentedColormap.from_list('success', ['#f3f2f0', '#2b5c9e'])
background = table_background()
ox, oy = CROP[0], CROP[1]
cols = [COL0 + COL_PITCH * j - ox for j in range(len(d['y']))]
rows = [ROW0 + ROW_PITCH * i - oy for i in range(len(d['x']))]

fig, axes = plt.subplots(1, 2, figsize=(13, 6.6), layout='constrained')
fig.suptitle(f'위치별 파지·복귀 성공 횟수 (위치당 {d["repeats"]}회)', x=0.02, ha='left', fontsize=16)
outline = [pe.withStroke(linewidth=3, foreground='white')]
for ax, (label, grid) in zip(axes, d['grids'].items()):
    grid = np.array(grid)
    ax.imshow(background)
    marked = {tuple(ij) for ij in d.get('marks', {}).values()}
    for (i, j), v in np.ndenumerate(grid):
        ax.add_patch(Rectangle((cols[j] - COL_PITCH / 2, rows[i] - ROW_PITCH / 2), COL_PITCH, ROW_PITCH,
                               facecolor=cmap(v / d['repeats']), alpha=0.9,
                               edgecolor='white', linewidth=0.8))
        shift = 10 if (i, j) in marked else 0
        ax.text(cols[j] - shift, rows[i] + shift / 2, str(v), ha='center', va='center', fontsize=12,
                color='white' if v >= 0.6 * d['repeats'] else '#1f2937')
    for mark, (i, j) in d.get('marks', {}).items():
        ax.text(cols[j] + COL_PITCH / 2 - 4, rows[i] - ROW_PITCH / 2 + 2, mark, ha='right', va='top',
                fontsize=12, fontweight='bold', color='#d62828', path_effects=outline)
    ax.text(background.shape[1] / 2, background.shape[0] - 40, '로봇', ha='center', va='center',
            fontsize=15, color='white')
    ax.set_title(f'{label}  {grid.sum()}/{grid.size * d["repeats"]} ({grid.sum() / (grid.size * d["repeats"]) * 100:.1f}%)', loc='left', fontsize=15)
    ax.xaxis.tick_top()
    ax.xaxis.set_label_position('top')
    ax.set_xticks(cols, [f'{y:.2f}' for y in d['y']], fontsize=10, color='#4b5563')
    ax.set_yticks(rows, [f'{x:.3f}' for x in d['x']], fontsize=11, color='#4b5563')
    ax.set(xlabel='Y 위치 (m)', ylabel='X 위치 (m)')
    ax.tick_params(length=0)
    ax.spines[:].set_visible(False)

buffer = BytesIO()
fig.savefig(buffer, format='png', dpi=170, facecolor='#fafafa')
Image.open(buffer).save(IMAGE, 'WEBP', quality=88, method=6)
print(IMAGE)
