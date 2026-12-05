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
BG, FG, MUTED = '#10141e', '#edf2f7', '#8590a3'
BLUE, GOLD, GREEN = '#58c4dd', '#ffcf64', '#83c98a'
for weight in ('Regular', 'Bold'):
    font_manager.fontManager.addfont(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc')
plt.rcParams.update({'font.family': 'Noto Sans CJK JP', 'font.size': 13,
                     'text.color': FG, 'axes.labelcolor': MUTED,
                     'xtick.color': MUTED, 'ytick.color': MUTED,
                     'axes.edgecolor': '#465065', 'axes.facecolor': BG})


def canvas(number, title, subtitle):
    fig = plt.figure(figsize=(12, 6), facecolor=BG)
    fig.text(.065, .91, number, color=BLUE, fontsize=21, weight='bold')
    fig.text(.12, .91, title, fontsize=23, weight='bold')
    fig.text(.065, .835, subtitle, color=MUTED, fontsize=13)
    ax = fig.add_axes([.10, .16, .84, .57])
    ax.spines[['top', 'right']].set_visible(False)
    ax.grid(axis='y', color='#252d3d', lw=.8)
    ax.set_axisbelow(True)
    return fig, ax


def save(fig, suffix):
    buffer = BytesIO()
    fig.savefig(buffer, format='png', dpi=160, facecolor=BG)
    dest = IMAGE.with_name(f'ai-worker-chunk-{suffix}.webp')
    Image.open(buffer).convert('RGB').save(dest, 'WEBP', quality=94)
    plt.close(fig)
    print(dest)


ks = d['k_star']
start = ks + 1
k = np.arange(len(d['raw_deg']))
distance = np.array(d['distance'])
fig, ax = canvas('01', '새 계획의 어디부터 이어 갈까?',
                 '한 번의 예측 = 시간순 명령 16개     ·     이전 마지막 명령과의 L2 거리 비교')
colors = [MUTED if i < start else BLUE for i in k]
ax.vlines(k, 0, distance, color=colors, lw=2, alpha=.65)
ax.plot(k, distance, color=MUTED, lw=1, alpha=.4)
ax.scatter(k, distance, c=colors, s=50, zorder=3)
ax.scatter([ks], [distance[ks]], s=200, facecolors=BG, edgecolors=GOLD, lw=2.5, zorder=4)
ax.annotate('가장 가까운 6번', (ks, distance[ks]), xytext=(3.8, .20),
            color=GOLD, fontsize=16, weight='bold',
            arrowprops=dict(arrowstyle='->', color=GOLD, connectionstyle='arc3,rad=-.15'))
ax.annotate('7번부터 이어 붙임', (start, distance[start]), xytext=(8.2, .135),
            color=BLUE, fontsize=16, weight='bold',
            arrowprops=dict(arrowstyle='->', color=BLUE))
ax.plot([0, ks], [-.025, -.025], color=MUTED, lw=3)
ax.plot([start, 15], [-.025, -.025], color=BLUE, lw=3)
ax.set(xlim=(-.5, 15.5), ylim=(-.04, .33), xticks=k,
       yticks=[0, .1, .2, .3], xlabel='새 청크의 스텝 번호 (0부터 시작) → 시간순',
       ylabel='이전 마지막 명령과의 거리')
save(fig, 'alignment')

raw = np.array(d['raw_deg'])[start:]
interp = np.array(d['interpolated_deg'])
blend = np.array(d['blended_deg'])
t_raw = np.arange(len(raw)) / INFERENCE_HZ * 1000
t_out = np.arange(len(interp)) / CONTROL_HZ * 1000
fig, ax = canvas('02', '명령 사이를 직선으로 채우기',
                 '같은 청크의 오른팔 7번 관절     ·     연결할 위치를 정한 뒤, 앞 100 ms 확대')
ax.plot(t_raw, raw, color=BLUE, lw=2)
ax.scatter(t_raw, raw, s=120, facecolors=BG, edgecolors=BLUE, lw=2.5, zorder=4)
mask = (t_out <= 100) & (t_out > 0)
ax.scatter(t_out[mask], interp[mask], color=GREEN, s=36, zorder=5)
ax.annotate('원래 명령 · 33.3 ms 간격', (t_raw[1], raw[1]), xytext=(3, 31.25),
            color=BLUE, fontsize=16, weight='bold',
            arrowprops=dict(arrowstyle='->', color=BLUE))
ax.annotate('채운 명령 · 10 ms 간격', (60, interp[6]), xytext=(43, 30.4),
            color=GREEN, fontsize=16, weight='bold',
            arrowprops=dict(arrowstyle='->', color=GREEN))
ax.set(xlim=(-3, 104), ylim=(25, 32), xticks=[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
       xlabel='새 청크 시작 후 시간 (ms)', ylabel='관절 명령 (°)')
save(fig, 'interpolation')

fig, ax = canvas('03', '첫 0.2초는 이전 마지막 명령과 섞기',
                 '노랑은 고정된 이전 마지막 값     ·     새 명령의 비중을 점점 늘림')
a = d['anchor_deg']
ax.axvspan(0, 200, color=BLUE, alpha=.065)
ax.axvline(200, color=MUTED, lw=1, ls=':')
ax.axhline(a, color=GOLD, lw=1.6, ls='--', alpha=.9)
ax.plot(t_out, interp, color=GREEN, lw=1.8, ls='--', alpha=.85)
ax.plot(t_out, blend, color=BLUE, lw=3)
ax.scatter([0], [blend[0]], s=45, color=BLUE, zorder=5)
ax.text(7, 31.3, f'이전 마지막 값  {a:.2f}°', color=GOLD, fontsize=14)
ax.text(209, 31.3, '이후 새 명령 그대로', color=FG, fontsize=12, ha='center')
ax.annotate('섞은 뒤 출력', (100, blend[10]), xytext=(127, 28.5),
            color=BLUE, fontsize=16, weight='bold',
            arrowprops=dict(arrowstyle='->', color=BLUE))
ax.annotate('보간한 새 명령', (100, interp[10]), xytext=(17, 22),
            color=GREEN, fontsize=15,
            arrowprops=dict(arrowstyle='->', color=GREEN))
# 실제 로그의 10번째 출력: 새 값 비중 10/21. 두 값 사이에서 출력이 이동한다.
i = 9
ax.plot([t_out[i], t_out[i]], [interp[i], a], color=FG, alpha=.5, lw=1.5)
ax.scatter([t_out[i]], [blend[i]], s=65, color=BLUE, edgecolor=FG, zorder=5)
ax.set(xlim=(-5, 270), ylim=(15, 33), xticks=[0, 50, 100, 150, 200, 250],
       xlabel='새 청크 시작 후 시간 (ms)', ylabel='관절 명령 (°)')
save(fig, 'blending')
