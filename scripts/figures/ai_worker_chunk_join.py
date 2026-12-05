"""GR00T 청크 처리 설명: 정렬은 과거 로그, 보간은 현재 15 Hz 설명용 예시.
블렌딩 그림은 현재 주기의 설명용 궤적에 과거 로그에서 확인한 혼합 비율을 적용한다.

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
# Historical replay settings must stay matched to the archived log.
LOG_INFERENCE_HZ, CONTROL_HZ, WINDOW_S = 30.0, 100.0, 0.3
DISPLAY_ACTION_HZ = 15.0


def export(raw_path, processor_dir):
    sys.path.insert(0, str(processor_dir))
    from action_chunk_processing.action_chunk_processor import ActionChunkProcessor

    rows = [json.loads(line) for line in Path(raw_path).read_text().splitlines() if line.strip()]
    aligns = [r for r in rows if r['kind'] == 'align']
    pushes = [r for r in rows if r['kind'] == 'push']
    proc = ActionChunkProcessor(inference_hz=LOG_INFERENCE_HZ, control_hz=CONTROL_HZ, chunk_align_window_s=WINDOW_S)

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
    expected = int(round(delay * LOG_INFERENCE_HZ))
    window = max(1, int(round(WINDOW_S * LOG_INFERENCE_HZ)))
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


def sequence(ax, fade=False, offset=0):
    for i in range(16):
        color = '#394252' if fade and i <= d['k_star'] else BLUE
        ax.scatter(offset+i, .2, s=65, color=color, zorder=3)
        if i < 15:
            ax.plot([offset+i, offset+i+1], [.2, .2], color=color, lw=1.2, alpha=.6)
    for i in [0, 6, 7, 15]:
        ax.text(offset+i, -.22, str(i), color=MUTED, ha='center', fontsize=12)


# Positions encode execution order, not L2 distance.
fig, axes = plt.subplots(2, 1, figsize=(12, 4.8), facecolor=BG)
fig.subplots_adjust(left=.045, right=.96, top=.96, bottom=.04, hspace=.16)
for n,ax in enumerate(axes):
    ax.set(xlim=(-4.5, 23), ylim=(-.35, 2.2))
    ax.axis('off')
    ax.text(-4.1, 1.9, f'{n+1:02d}', color=BLUE, fontsize=14, weight='bold')
    ax.text(-2.7, 1.9, ['가까운 명령 찾기','다음부터 연결'][n], fontsize=17, weight='bold')
    ax.text(-4.1, 1.2, '이전 청크', color=GOLD, fontsize=14, va='center')
    ax.text(-4.1, .2, '다음 청크', color=BLUE, fontsize=14, va='center')
    # Show the tail of the previous chunk leading into its last command.
    ax.plot([0,6], [1.2,1.2], color=GOLD, lw=1.5, alpha=.5)
    ax.scatter(np.arange(6), np.full(6,1.2), s=55, color=GOLD, alpha=.6, zorder=4)
    sequence(ax,fade=bool(n),offset=7)
    ax.scatter(6,1.2,s=105,color=GOLD,zorder=5)
    ax.text(6.45,1.42,'마지막 명령',color=GOLD,fontsize=14)
    if n==0:
        for i in range(16):
            ax.plot([6,7+i],[1.2,.2],color=MUTED,alpha=.12,lw=1)
        ax.plot([6,13],[1.2,.2],color=GOLD,lw=2)
        ax.scatter(13,.2,s=210,facecolors=BG,edgecolors=GOLD,lw=2.5,zorder=6)
        ax.text(14,.58,'가장 가까움',color=GOLD,fontsize=14)
    else:
        ax.annotate('',(14,.28),(6,1.15),arrowprops=dict(arrowstyle='->',color=BLUE,lw=2.5,connectionstyle='arc3,rad=-.12'))
        ax.text(9,.55,'건너뜀',color=MUTED,fontsize=14)
save(fig,'alignment')

raw=np.array(d['raw_deg'])[d['k_star']+1:]
interp=np.array(d['interpolated_deg'])
blend=np.array(d['blended_deg'])
fig,axes=board('선형 보간',2)
x0,x1=3,12
y0,y1=.25,1.15
for n,ax in enumerate(axes):
    heading(ax,n+1,[f'{1000 / DISPLAY_ACTION_HZ:.1f} ms 간격 · 15 Hz','직선으로 채워 10 ms 간격 · 100 Hz'][n])
    for x,y in [(x0,y0),(x1,y1)]:
        ax.scatter(x,y,s=130,facecolors=BG,edgecolors=BLUE,lw=2.5,zorder=5)
    if n==0:
        ax.text(x0-.5,y0+.15,'20°',color=BLUE,ha='right',fontsize=14)
        ax.text(x1+.5,y1,'30°',color=BLUE,fontsize=14)
    else:
        ax.plot([x0,x1],[y0,y1],color=BLUE,lw=2,alpha=.5)
        positions=[]
        # Illustrative 20° → 30° interval at the current 15 Hz setting.
        for i in range(1, 7):
            f=(i / CONTROL_HZ) / (1 / DISPLAY_ACTION_HZ)
            x=x0+f*(x1-x0);y=y0+f*(y1-y0)
            positions.append(x)
            ax.scatter(x,y,s=70,color=GREEN,zorder=6)
        ax.annotate('',(positions[0],-.08),(positions[1],-.08),arrowprops=dict(arrowstyle='<->',color=GREEN))
        ax.text(sum(positions[:2])/2,-.31,'10 ms',ha='center',color=GREEN,fontsize=12)
save(fig,'interpolation')

# Explanatory trajectory at the current 15 Hz / 100 Hz setting.
# It is not a measured trajectory. Preserve the replayed blend's discrete ramp:
# the first output already contains 1/21 new command; at 0.2 s it is fully new.
t=np.arange(31)/CONTROL_HZ
model_t=np.arange(6)/DISPLAY_ACTION_HZ
model_q=24+10*model_t
new_q=np.interp(t,model_t,model_q)
anchor=20.0
weight=np.minimum((np.arange(len(t))+1)/21,1)
out=(1-weight)*anchor+weight*new_q
previous_t=np.arange(-12,0)/CONTROL_HZ
previous_q=np.linspace(18,anchor,len(previous_t))
fig=plt.figure(figsize=(12,5.2),facecolor=BG)
fig.text(.06,.91,'청크 경계의 선형 블렌딩',fontsize=23,weight='bold')
ax=fig.add_axes([.09,.17,.86,.61])
ax.spines[['top','right']].set_visible(False)
ax.axvspan(0,.2,color=BLUE,alpha=.09)
ax.axvline(0,color=MUTED,lw=1.2,ls=':')
ax.axvline(.2,color=MUTED,lw=1,ls=':',alpha=.6)
ax.plot(previous_t,previous_q,color=GOLD,lw=3)
ax.scatter([previous_t[-1]],[anchor],s=65,color=GOLD,zorder=5)
ax.plot(t,new_q,color=GREEN,lw=2,ls='--',alpha=.9)
ax.plot(np.r_[previous_t[-1],t],np.r_[anchor,out],color=BLUE,lw=3,zorder=4)
ax.text(-.12,19.8,'이전 청크',color=GOLD,fontsize=15)
ax.text(.025,25.1,'새 명령',color=GREEN,fontsize=15)
ax.annotate('실제 보낼 명령',(.10,out[10]),xytext=(.14,20.5),
            color=BLUE,fontsize=15,arrowprops=dict(arrowstyle='->',color=BLUE,lw=1.2))
ax.text(.10,28.0,'0.2초 블렌딩',color=BLUE,fontsize=16,ha='center',weight='bold')
ax.set(xlim=(-.14,.32),ylim=(17,29),xticks=[0,.2,.3],
       xticklabels=['0 · 청크 경계','0.2','0.3'],yticks=[20,24,28],
       xlabel='시간 (초)',ylabel='관절 명령 (°)')
save(fig,'blending')
