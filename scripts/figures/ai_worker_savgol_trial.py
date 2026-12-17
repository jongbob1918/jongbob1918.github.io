"""Export one paired 15 Hz policy / 100 Hz control trial and its figures.

Usage: python3 scripts/figures/ai_worker_savgol_trial.py EXPERIMENT_DIRECTORY
With no argument, redraw the figures from the exported public JSON.
"""
import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from scipy.signal import savgol_filter
import yaml

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'assets/data/ai-worker-savgol-trial.json'
IMAGES = ROOT / 'assets/images'


def export(source):
    runs = {}
    for label in ('off', 'on'):
        folder = source / 'runs' / f'{label}_100hz'
        rows = [json.loads(line) for line in (folder / 'raw_chunks.jsonl').read_text().splitlines()]
        chunks = [r for r in rows if r['kind'] == 'chunk']
        commands = [r for r in rows if r['kind'] == 'cmd']
        assert chunks and commands
        assert all(r['inference_hz'] == 15 and r['control_hz'] == 100 for r in chunks)
        start = commands[0]['t']
        results = json.loads((folder / 'results/results.json').read_text())
        assert len(results) == 1 and results[0]['valid']
        settings = yaml.safe_load((folder / 'smoothing_used.yaml').read_text())
        assert settings['chunk_savgol']['window'] == (0 if label == 'off' else 9)
        assert settings['chunk_savgol']['order'] == 2
        trial_folder = folder / 'results' / 'graspnet_15hz_100hz_p39_00'
        initial = json.loads((trial_folder / 'initial.json').read_text())
        assert initial['comparison']['valid']
        runs[label] = dict(start_wall_time=start, result=results[0], chunk_count=len(chunks),
                           initial_scene_check=initial['comparison'], smoothing=settings,
                           command_time_s=[round(r['t'] - start, 6) for r in commands],
                           joint7_deg=[round(float(np.rad2deg(r['q'][14])), 5) for r in commands])
        if label == 'off':
            # Fixed time selection: first chunk at or after five seconds of motion.
            chunk = next(r for r in chunks if r['t'] >= start + 5)
            raw = np.asarray(chunk['raw'])[:, 14]
            assert len(raw) == 16 and np.isfinite(raw).all()
            sample = dict(offset_s=chunk['t']-start, raw_joint7_deg=np.rad2deg(raw).tolist(),
                          smoothed_joint7_deg=np.rad2deg(savgol_filter(raw, 9, 2, mode='interp')).tolist())
    data = dict(experiment=source.name, position='p39', policy_hz=15, control_hz=100,
                window=9, order=2, joint='arm_r_joint7', chunk=sample, runs=runs,
                note='Chunk smoothing is replayed on the same OFF raw chunk. Command traces are separate OFF/ON rollouts.')
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def axes():
    fig, ax = plt.subplots(figsize=(9, 3.5), layout='constrained')
    ax.spines[['top', 'right']].set_visible(False)
    ax.grid(alpha=.18)
    ax.set_ylabel('Joint 7 command (deg)')
    return fig, ax


def comparison_legend(ax):
    ax.legend(frameon=False, loc='lower center', bbox_to_anchor=(.5, 1), ncol=2)


def save(fig, name):
    fig.savefig(IMAGES / name, dpi=180, facecolor='white')
    plt.close(fig)


if len(sys.argv) > 1:
    export(Path(sys.argv[1]))
d = json.loads(DATA.read_text())
plt.rcParams.update({'font.size': 11, 'axes.labelcolor': '#334155', 'axes.edgecolor': '#94a3b8'})
t = np.arange(len(d['chunk']['raw_joint7_deg'])) / d['policy_hz']
fig, ax = axes()
ax.plot(t, d['chunk']['raw_joint7_deg'], 'o-', color='#d1495b', label='Raw chunk · 15 Hz', markersize=4)
ax.set_xlabel('Time within chunk (s)')
ax.legend(frameon=False)
save(fig, 'ai-worker-raw-chunk-15hz.webp')

fig, ax = axes()
ax.plot(t, d['chunk']['raw_joint7_deg'], 'o--', color='#d1495b', label='Smoothing OFF · 15 Hz', markersize=4)
ax.plot(t, d['chunk']['smoothed_joint7_deg'], 'o-', color='#2b5c9e', label='Smoothing ON · 15 Hz', markersize=4)
ax.set_xlabel('Time within chunk (s)')
comparison_legend(ax)
save(fig, 'ai-worker-smoothed-chunk-15hz.webp')

fig, ax = axes()
for mode, color in [('off', '#d1495b'), ('on', '#2b5c9e')]:
    run = d['runs'][mode]
    ax.plot(run['command_time_s'], run['joint7_deg'], color=color, linewidth=1.2,
            linestyle='--' if mode == 'off' else '-',
            label=f'Smoothing {mode.upper()} · 100 Hz')
ax.set_xlabel('Time since first command (s)')
comparison_legend(ax)
save(fig, 'ai-worker-savgol-trial-100hz.webp')
