"""GR00T 청크 이음매(L2 정렬 → 선형 보간 → 블렌딩)를 실제 추론 로그로 그린다.

로그: 2026-11-10 Isaac Lab 추론 실행(task653_graspnet_150000, 30 Hz 추론 · 100 Hz 제어,
L2 정렬 탐색 0.3초)의 raw_chunks.jsonl. 각 줄에 모델이 낸 16스텝 청크, anchor, 시작 지연이 있다.
로그의 원본 청크를 cyclo_intelligence ActionChunkProcessor에 그대로 넣어 단계별 값을 재현한다.
재현한 버린 스텝 수·생성 명령 수는 로그의 318건과 모두 일치해야 한다.

Usage:
  python3 scripts/figures/ai_worker_chunk_join.py RAW_CHUNKS_JSONL ACTION_CHUNK_PROCESSING_DIR  # 데이터 추출 + 그림
  python3 scripts/figures/ai_worker_chunk_join.py                                             # 저장된 데이터로 그림
"""
import json
import sys
from io import BytesIO
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from matplotlib import font_manager
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'assets/data/ai-worker-chunk-join.json'
IMAGE = ROOT / 'assets/images/ai-worker-chunk-join.webp'

EVENT = 12        # 그림에 쓸 정렬 이벤트(첫 시도 안에서 팔이 크게 움직이는 구간)
JOINT = 14        # 22차원 행동 벡터의 arm_r_joint7
INFERENCE_HZ, CONTROL_HZ, WINDOW_S = 30.0, 100.0, 0.3


def export(raw_path, processor_dir):
    sys.path.insert(0, str(processor_dir))
    from action_chunk_processing.action_chunk_processor import ActionChunkProcessor

    rows = [json.loads(line) for line in Path(raw_path).read_text().splitlines() if line.strip()]
    aligns = [r for r in rows if r['kind'] == 'align']
    pushes = [r for r in rows if r['kind'] == 'push']
    proc = ActionChunkProcessor(inference_hz=INFERENCE_HZ, control_hz=CONTROL_HZ, chunk_align_window_s=WINDOW_S)

    def run(a):
        raw = np.array(a['raw'])
        anchor = None if a['anchor'] is None else np.array(a['anchor'])
        aligned = raw if anchor is None else proc._l2_align(raw, anchor, a['scheduled_delay'])
        interp = proc._interpolate(aligned) if len(aligned) else aligned
        return raw, anchor, aligned, interp, proc._blend(interp, anchor) if len(interp) else interp

    for a, p in zip(aligns, pushes):
        raw, _, aligned, _, out = run(a)
        if (len(raw) - len(aligned), len(out)) != (a['dropped'], p['produced']):
            raise ValueError('Runtime reproduction does not match the log')

    prev_out = run(aligns[EVENT - 1])[4]
    raw, anchor, aligned, interp, out = run(aligns[EVENT])
    if not np.allclose(prev_out[-1], anchor):
        raise ValueError('Anchor should be the last queued command of the previous chunk')
    delay = aligns[EVENT]['scheduled_delay']
    expected = int(round(delay * INFERENCE_HZ))
    window = max(1, int(round(WINDOW_S * INFERENCE_HZ)))
    lo, hi = max(0, expected - window), min(len(raw), expected + window + 1)
    start = len(raw) - len(aligned)
    remaining = np.array([a['remaining'] for a in aligns[1:]])
    produced = np.array([p['produced'] for p in pushes[1:]])
    data = {
        'source': 'sg2_fixed_test_20261110/shared_geometry_default, task653_graspnet_150000',
        'event': EVENT, 'joint': 'arm_r_joint7',
        'scheduled_delay_s': delay, 'search': [lo, hi], 'k_star': start - 1,
        'distance': np.linalg.norm(raw - anchor, axis=1).tolist(),
        'raw_deg': np.rad2deg(raw[:, JOINT]).tolist(),
        'anchor_deg': float(np.rad2deg(anchor[JOINT])),
        'previous_deg': np.rad2deg(prev_out[-30:, JOINT]).tolist(),
        'interpolated_deg': np.rad2deg(interp[:, JOINT]).tolist(),
        'blended_deg': np.rad2deg(out[:, JOINT]).tolist(),
        'stats': {
            'events': int(len(remaining)),
            'median_kept_steps': float(np.median(remaining)),
            'fully_blended': int((produced <= 20).sum()),
            'mean_scheduled_delay_s': float(np.mean([a['scheduled_delay'] for a in aligns])),
        },
    }
    DATA.parent.mkdir(parents=True, exist_ok=True)
    DATA.write_text(json.dumps(data, indent=1))


if len(sys.argv) == 3:
    export(*sys.argv[1:])
elif len(sys.argv) != 1:
    raise SystemExit(__doc__)

d = json.loads(DATA.read_text())
BLUE, LIGHT, GRAY, INK, ORANGE = '#2563eb', '#93c5fd', '#94a3b8', '#334155', '#ea580c'
# 파이프라인 그림과 같은 Noto Sans CJK. ttc의 첫 글꼴 이름은 JP지만 한글 글리프는 같다.
for weight in ('Regular', 'Bold'):
    font_manager.fontManager.addfont(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc')
plt.rcParams.update({'font.family': 'Noto Sans CJK JP', 'font.size': 12, 'axes.edgecolor': '#cbd5e1'})
fig, (top, ax) = plt.subplots(2, 1, figsize=(11, 7.2), sharex=True, layout='constrained',
                              gridspec_kw={'height_ratios': [1, 2.2]})

k = np.arange(len(d['raw_deg']))
lo, hi = d['search']
ks, start = d['k_star'], d['k_star'] + 1
# 가로축: 새 청크로 전환되는 순간 = 0. 런타임은 청크의 k*+1번 스텝을 이 순간에 실행하므로
# k번 스텝은 (k - k* - 1) / 30 초에 놓이고, 버린 스텝은 이미 지나간 음수 시간에 들어간다.
t_raw = (k - start) / INFERENCE_HZ * 1000
expected = (round(d['scheduled_delay_s'] * INFERENCE_HZ) - start) / INFERENCE_HZ * 1000
kept = k >= start
col = np.where(kept, BLUE, GRAY)

# ① L2 정렬: anchor와 각 스텝의 거리
dist = np.array(d['distance'])
top.axvspan(t_raw[lo] - 12, t_raw[hi - 1] + 12, color='#eff6ff', zorder=0)
top.vlines(t_raw, 0, dist, color=col, linewidth=2)
top.scatter(t_raw, dist, s=28, color=col, zorder=3)
top.scatter([t_raw[ks]], [dist[ks]], s=150, facecolor='none', edgecolor=ORANGE, linewidth=2, zorder=4)
top.annotate(f'k* = {ks}: anchor와 가장 가까운 스텝 → 다음 스텝부터 사용', (t_raw[ks], dist[ks]),
             xytext=(t_raw[0], dist.max() * 0.86), textcoords='data', color=ORANGE, fontweight='bold',
             arrowprops=dict(arrowstyle='-', color=ORANGE, lw=1.2, shrinkB=8))
top.text(t_raw[lo] - 6, dist.max() * 1.24, '① L2 정렬: 예상 시점 ±0.3초 안에서 탐색 (이 예시는 16스텝 전체)',
         color=BLUE, fontweight='bold', va='top')
top.set(ylabel='anchor와의\nL2 거리', ylim=(0, dist.max() * 1.32))

# ②③ 보간·블렌딩: 관절 하나의 명령
prev = np.array(d['previous_deg'])
t_prev = -(np.arange(len(prev))[::-1] + 1) * 10
blend = np.array(d['blended_deg'])
interp = np.array(d['interpolated_deg'])
t_out = np.arange(len(blend)) * 10
raw = np.array(d['raw_deg'])
ax.axvspan(0, 200, color='#eff6ff', zorder=0)
ax.axvline(0, color='#cbd5e1', linewidth=1, zorder=1)
ax.text(6, 0.97, '③ 블렌딩 0.2초', transform=ax.get_xaxis_transform(), color=BLUE, fontweight='bold', va='top')
ax.plot(t_prev, prev, color=GRAY, linewidth=2.4, label='이전 청크 명령 (100 Hz)')
ax.scatter(t_raw[~kept], raw[~kept], s=46, facecolor='white', edgecolor=GRAY, linewidth=1.6, zorder=4, label='새 청크: 버린 스텝')
ax.scatter(t_raw[kept], raw[kept], s=46, facecolor='white', edgecolor=BLUE, linewidth=1.8, zorder=4, label='새 청크: 사용한 스텝 (30 Hz)')
ax.plot(t_out, interp, color=LIGHT, linewidth=2, linestyle='--', label='② 선형 보간만 한 경우')
ax.plot(t_out, blend, color=BLUE, linewidth=2.6, label='블렌딩 후 실제 명령 (100 Hz)')
ax.scatter([-10], [d['anchor_deg']], s=64, color=INK, zorder=5)
ax.annotate('anchor', (-10, d['anchor_deg']), xytext=(-70, -22), textcoords='offset points', color=INK, fontweight='bold')
ax.set(xlabel='새 청크로 전환된 뒤 시간 (ms)', ylabel=f'{d["joint"]} 명령 (°)')
ax.legend(frameon=False, loc='upper right', fontsize=11)

for a in (top, ax):
    a.grid(color='#e2e8f0')
    a.set_axisbelow(True)
    a.spines[['top', 'right']].set_visible(False)

buffer = BytesIO()
fig.savefig(buffer, format='png', dpi=180, facecolor='white')
Image.open(buffer).convert('RGB').save(IMAGE, 'WEBP', quality=92)
plt.close(fig)
print(json.dumps(d['stats'], ensure_ascii=False))
