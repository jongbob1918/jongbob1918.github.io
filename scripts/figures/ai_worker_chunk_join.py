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


def board(title, count):
    fig, axes = plt.subplots(count, 1, figsize=(12, count * 2.35 + 1), facecolor=BG)
    fig.subplots_adjust(left=.055, right=.96, top=1 - .85/(count*2.35+1), bottom=.025, hspace=.12)
    fig.text(.055, 1-.48/(count*2.35+1), title, fontsize=23, weight='bold')
    for ax in axes:
        ax.set(xlim=(-1, 16), ylim=(-.35, 2.2))
        ax.axis('off')
    return fig, axes


def heading(ax, n, text):
    ax.text(-.9, 1.9, f'{n:02d}', color=BLUE, fontsize=14, weight='bold')
    ax.text(.1, 1.9, text, fontsize=17, weight='bold')


def save(fig, suffix):
    buffer = BytesIO()
    fig.savefig(buffer, format='png', dpi=140, facecolor=BG)
    dest = IMAGE.with_name(f'ai-worker-chunk-{suffix}.webp')
    Image.open(buffer).convert('RGB').save(dest, 'WEBP', quality=94)
    plt.close(fig)
    print(dest)


def sequence(ax, fade=False):
    for i in range(16):
        color = '#394252' if fade and i <= d['k_star'] else BLUE
        ax.scatter(i, .2, s=65, color=color, zorder=3)
        if i < 15:
            ax.plot([i, i+1], [.2, .2], color=color, lw=1.2, alpha=.6)
    for i in [0, 6, 7, 15]:
        ax.text(i, -.22, str(i), color=MUTED, ha='center', fontsize=12)


# L2 is computed on the full action vector. Horizontal position below encodes
# time order only; connector lengths do not represent action-space distances.
fig, axes = board('L2 정렬 · 새 계획을 어디부터 이을까?', 4)
ax=axes[0]
heading(ax, 1, '한 번의 예측은 시간순 명령 16개')
sequence(ax)
ax.annotate('점 하나 = 모든 관절의 목표값', (2, .2), xytext=(.5, 1.1),
            color=BLUE, fontsize=14, arrowprops=dict(arrowstyle='->', color=BLUE))
ax.annotate('실행 순서', (14.7, 1.05), xytext=(11, 1.05), color=MUTED,
            arrowprops=dict(arrowstyle='->', color=MUTED))
ax=axes[1]
heading(ax, 2, '이전 마지막 명령과 각 스텝의 값을 비교')
sequence(ax)
ax.scatter(6, 1.25, s=105, color=GOLD, zorder=5)
ax.text(6.45, 1.22, '이전 마지막 명령', color=GOLD, fontsize=14)
for i in range(16):
    ax.plot([6, i], [1.25, .2], color=MUTED, alpha=.18, lw=1)
ax.text(-.5, 1.0, '전체 관절값의 차이\n→ L2 거리', fontsize=13, color=MUTED, va='center')
ax=axes[2]
heading(ax, 3, '차이가 가장 작은 스텝을 찾음')
sequence(ax, fade=True)
ax.scatter(6, 1.25, s=105, color=GOLD, zorder=5)
ax.text(6.45, 1.22, '이전 마지막 명령', color=GOLD, fontsize=14)
ax.plot([6,6], [.2,1.25], color=GOLD, lw=2)
ax.scatter(6,.2,s=210,facecolors=BG,edgecolors=GOLD,lw=2.5,zorder=6)
ax.text(7, .65, '이 로그에서는 6번', color=GOLD, fontsize=15)
ax=axes[3]
heading(ax, 4, '그다음인 7번부터 이어 붙임')
sequence(ax, fade=True)
ax.scatter(6,1.25,s=105,color=GOLD,zorder=5)
ax.text(6.45,1.22,'이전 마지막 명령',color=GOLD,fontsize=14)
ax.annotate('', (7,.28), (6,1.2), arrowprops=dict(arrowstyle='->',color=BLUE,lw=2.5,connectionstyle='arc3,rad=-.35'))
ax.text(1.5, .8, '0~6번은 건너뜀',color=MUTED,fontsize=14)
ax.text(10, .8, '7 → 8 → … → 15',color=BLUE,fontsize=15)
save(fig,'alignment')

# Actual adjacent retained samples, enlarged identically in all three panels.
raw=np.array(d['raw_deg'])[d['k_star']+1:]
interp=np.array(d['interpolated_deg'])
blend=np.array(d['blended_deg'])
fig,axes=board('선형 보간 · 두 명령 사이를 채우기',3)
x0,x1=3,12
y0,y1=1.15,.25
for n,ax in enumerate(axes):
    heading(ax,n+1,['원래 명령 두 개 · 약 33.3 ms 간격','두 점을 직선으로 연결','10 ms마다 직선 위의 값을 읽음'][n])
    for x,y,val,t in [(x0,y0,raw[1],33.3),(x1,y1,raw[2],66.7)]:
        ax.scatter(x,y,s=130,facecolors=BG,edgecolors=BLUE,lw=2.5,zorder=5)
        ax.text(x-.55,y+.23,f'{val:.2f}°',color=BLUE,ha='right',fontsize=14)
        ax.text(x,-.2,f'{t} ms',color=MUTED,ha='center',fontsize=12)
    if n>=1:
        ax.plot([x0,x1],[y0,y1],color=BLUE,lw=2,alpha=.65)
    if n==2:
        for i in [4,5,6]:
            fraction=(i*10-1000/30)/(1000/30)
            x=x0+fraction*(x1-x0); y=y0+fraction*(y1-y0)
            ax.scatter(x,y,s=65,color=GREEN,zorder=6)
            ax.plot([x,x],[-.02,y],color=GREEN,alpha=.25,lw=1)
            ax.text(x,-.2,f'{i*10}',ha='center',color=GREEN,fontsize=12)
        ax.text(12.8,1.0,'100 Hz',color=GREEN,fontsize=16)
save(fig,'interpolation')

# A mixing ruler, not a joint-angle axis: its position encodes new-command
# weight. Endpoint values change with time, while the previous command stays fixed.
a=d['anchor_deg']
fig,axes=board('블렌딩 · 새 명령의 비중을 늘리기',3)
for n,(ax,i) in enumerate(zip(axes,[0,10,20])):
    alpha=(blend[i]-a)/(interp[i]-a)
    heading(ax,n+1,['시작 · 이전 마지막 값에 가깝게','0.1초 · 두 값을 섞어서','0.2초 · 새 명령 그대로'][n])
    left,right=2,13
    output=left+alpha*(right-left)
    ax.text(left,1.24,f'이전 마지막 값  {a:.2f}°',color=GOLD,ha='center',fontsize=13)
    ax.text(right,1.24,f'새 명령  {interp[i]:.2f}°',color=GREEN,ha='center',fontsize=13)
    ax.plot([left,right],[.45,.45],color=MUTED,lw=2,alpha=.5)
    ax.plot([left,output],[.45,.45],color=BLUE,lw=4,alpha=.65)
    ax.scatter([left,right],[.45,.45],s=95,c=[GOLD,GREEN],zorder=4)
    ax.scatter(output,.45,s=190,facecolors=BG,edgecolors=BLUE,lw=3,zorder=5)
    ax.annotate(f'출력 {blend[i]:.2f}°', (output,.45),
                xytext=(min(11.8,max(4,output)),.9),ha='center',color=BLUE,fontsize=14,
                arrowprops=dict(arrowstyle='-',color=BLUE))
    ax.text(7.5,-.17,f'새 명령 비중  {alpha:.0%}',ha='center',color=BLUE,fontsize=13)
save(fig,'blending')
