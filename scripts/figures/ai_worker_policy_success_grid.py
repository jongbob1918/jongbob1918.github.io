"""GR00T 정책 평가(40개 위치 × 3회)의 위치별 성공 횟수를 수집 히트맵과 같은 격자로 그린다.

로그: automatic_collection/groot_fixed40_gui의 evaluation_active.log + evaluation_three.log
(모델 655 = GraspNet 시연, 656 = CenterPose 시연, 각 120회). 위치 좌표는 groot_fixed40_eval/positions.yaml.

Usage:
  python3 scripts/figures/ai_worker_policy_success_grid.py POSITIONS_YAML LOG [LOG ...]  # 데이터 추출 + 그림
  python3 scripts/figures/ai_worker_policy_success_grid.py                              # 저장된 데이터로 그림
"""
import json
import sys
from collections import defaultdict
from io import BytesIO
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from matplotlib import font_manager
from matplotlib.colors import LinearSegmentedColormap
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'assets/data/ai-worker-policy-success-grid.json'
IMAGE = ROOT / 'assets/images/ai-worker-policy-success-grid.webp'
MODELS = {'655': 'GraspNet 시연', '656': 'CenterPose 시연'}
REPEATS = 3


def export(positions_path, *logs):
    import yaml
    positions = yaml.safe_load(Path(positions_path).read_text())['positions']
    success, trials = defaultdict(int), defaultdict(int)
    for log in logs:
        for line in Path(log).read_text().splitlines():
            if line.startswith('RESULT '):
                r = json.loads(line[len('RESULT '):])
                trials[(r['model'], r['position'])] += 1
                success[(r['model'], r['position'])] += bool(r['success'])
    xs = sorted({round(v[0], 3) for v in positions.values()})
    ys = sorted({round(v[1], 3) for v in positions.values()})
    grids = {}
    for model in MODELS:
        grid = np.zeros((len(xs), len(ys)), dtype=int)
        for name, (x, y) in positions.items():
            if trials[(model, name)] != REPEATS:
                raise ValueError(f'{model} {name}: expected {REPEATS} trials, got {trials[(model, name)]}')
            grid[xs.index(round(x, 3)), ys.index(round(y, 3))] = success[(model, name)]
        grids[model] = grid.tolist()
    DATA.parent.mkdir(parents=True, exist_ok=True)
    DATA.write_text(json.dumps({'source': 'groot_fixed40_gui evaluation_active.log + evaluation_three.log',
                                'repeats': REPEATS, 'x': xs, 'y': ys, 'grids': grids}, indent=1))


if len(sys.argv) >= 3:
    export(*sys.argv[1:])
elif len(sys.argv) != 1:
    raise SystemExit(__doc__)

d = json.loads(DATA.read_text())
for weight in ('Regular', 'Bold'):
    font_manager.fontManager.addfont(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc')
plt.rcParams.update({'font.family': 'Noto Sans CJK JP', 'font.size': 12})
cmap = LinearSegmentedColormap.from_list('success', ['#f3f2f0', '#2b5c9e'])

fig, axes = plt.subplots(1, 2, figsize=(13, 4.6), layout='constrained')
fig.suptitle(f'정책 평가 위치별 성공 횟수 (위치당 {d["repeats"]}회)', x=0.02, ha='left', fontsize=16)
for ax, (model, label) in zip(axes, MODELS.items()):
    grid = np.array(d['grids'][model])
    ax.imshow(grid, cmap=cmap, vmin=0, vmax=d['repeats'], aspect='auto')
    for (i, j), v in np.ndenumerate(grid):
        ax.text(j, i, str(v), ha='center', va='center', fontsize=13,
                color='white' if v >= 2 else '#1f2937')
    ax.set_title(f'{label}  {grid.sum()}/{grid.size * d["repeats"]}', loc='left', fontsize=15)
    ax.set_xticks(range(len(d['y'])), [f'{y:.2f}' for y in d['y']], fontsize=10, color='#4b5563')
    ax.set_yticks(range(len(d['x'])), [f'{x:.3f}' for x in d['x']], fontsize=11, color='#4b5563')
    ax.set(xlabel='Y 위치 (m)', ylabel='X 위치 (m)')
    ax.tick_params(length=0)
    ax.spines[:].set_visible(False)

buffer = BytesIO()
fig.savefig(buffer, format='png', dpi=170, facecolor='#fafafa')
Image.open(buffer).convert('RGB').save(IMAGE, 'WEBP', quality=92)
plt.close(fig)
print({m: int(np.sum(g)) for m, g in d['grids'].items()})
