"""Render a recorded chunk and its offline Savitzky–Golay comparison.
Optional argument: sens_20261205/runs/base/raw_chunks.jsonl to refresh snapshot.
Selection: first chunk of right arm joint4 with range >5 deg and both increment signs.
This is a separate run (30 Hz action setting, 100 Hz control), not the failure video.
"""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.signal import savgol_filter
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'assets/data/ai-worker-chunk-smoothing.json'
if len(sys.argv) > 1:
    chunks = [r for line in Path(sys.argv[1]).read_text().splitlines()
              if (r := json.loads(line))['kind'] == 'chunk']
    for index, row in enumerate(chunks):
        q = np.rad2deg(np.array(row['raw'])[:, 11])
        if np.ptp(q) > 5 and (np.diff(q) > 0).any() and (np.diff(q) < 0).any():
            break
    else:
        raise ValueError('No matching chunk')
    DATA.write_text(json.dumps(dict(source='sens_20261205/runs/base/raw_chunks.jsonl',
        model='task655_graspnet_150000_localbb', chunk_index_zero_based=index,
        timestamp=row['t'], joint='arm_r_joint4', action_hz=row['inference_hz'],
        control_hz=row['control_hz'], raw_deg=q.tolist(), window=9, order=2,
        mode='interp', comparison='offline filtering of the same recorded raw chunk',
        selection='first chunk with joint4 range >5 deg and both increment signs'), indent=2)+'\n')
d = json.loads(DATA.read_text())
q = np.array(d['raw_deg'])
smooth = savgol_filter(q, d['window'], d['order'], mode=d['mode'])
assert len(q) == 16 and np.isfinite(smooth).all()
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 13,
                     'axes.spines.top': False, 'axes.spines.right': False})
x = np.arange(1, len(q)+1)
limits = (min(q.min(), smooth.min())-.65, max(q.max(), smooth.max())+.65)
for compare, name in [(False, 'raw'), (True, 'smoothed')]:
    fig, ax = plt.subplots(figsize=(10, 4.3), layout='constrained')
    ax.plot(x, q, 'o-', color='#64748b' if compare else '#2563eb',
            lw=1.8, ms=5, label='Raw')
    if compare:
        ax.plot(x, smooth, 'o-', color='#0f9488', lw=2.4, ms=4, label='Savitzky–Golay')
    ax.set(xlabel='Step in chunk', ylabel='Joint command (deg)',
           xlim=(.6,16.4), ylim=limits, xticks=[1,4,8,12,16])
    ax.grid(axis='y', alpha=.2)
    ax.legend(loc='upper left', frameon=False)
    fig.savefig(ROOT / f'assets/images/ai-worker-chunk-{name}.png', dpi=170)
    plt.close(fig)
print(f"Chunk {d['chunk_index_zero_based']}, {d['joint']}: rendered original and offline comparison")
