"""청크 경계에서 팔 관절 명령이 얼마나 튀는지, 처리 단계별로 추론 로그를 다시 돌려 잰다.

로그: 2026-11-10 Isaac Lab 추론 실행의 raw_chunks.jsonl (shared_geometry_default, shared_geometry_repeat).
같은 청크를 cyclo_intelligence ActionChunkProcessor에 넣어 세 경우를 비교한다.
  naive : 정렬 없이 새 청크 첫 스텝부터 100 Hz 보간
  l2    : L2 정렬 + 100 Hz 보간
  full  : L2 정렬 + 100 Hz 보간 + 0.2초 블렌딩 (평가에 쓴 설정)
지표: 경계 직전 명령(anchor)부터 새 명령 0.2초까지, 100 Hz 한 틱 사이 팔 관절(양팔 14개) 변화의 최댓값(°).
비교 기준(inner)은 같은 청크에서 블렌딩 구간 뒤 틱 변화의 최댓값이다. 실제 관절 궤적이 아닌 명령값이다.

Usage: python3 scripts/figures/ai_worker_chunk_seam.py ACTION_CHUNK_PROCESSING_DIR RAW_CHUNKS_JSONL [...]
"""
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'assets/data/ai-worker-chunk-seam.json'
ARM = list(range(0, 7)) + list(range(8, 15))   # 22차원 행동 벡터의 양팔 관절
BLEND_TICKS = 20

if len(sys.argv) < 3:
    raise SystemExit(__doc__)
sys.path.insert(0, sys.argv[1])
from action_chunk_processing.action_chunk_processor import ActionChunkProcessor

proc = ActionChunkProcessor(inference_hz=30.0, control_hz=100.0, chunk_align_window_s=0.3)


def max_tick(anchor, commands):
    seq = np.vstack([anchor[None], commands[:BLEND_TICKS + 1]])[:, ARM]
    return float(np.rad2deg(np.abs(np.diff(seq, axis=0)).max()))


result = {}
for path in sys.argv[2:]:
    rows = [json.loads(line) for line in Path(path).read_text().splitlines() if line.strip()]
    cases = {'naive': [], 'l2': [], 'full': [], 'inner': []}
    for a in (r for r in rows if r['kind'] == 'align' and r['anchor'] is not None):
        raw, anchor = np.array(a['raw']), np.array(a['anchor'])
        aligned = proc._l2_align(raw, anchor, a['scheduled_delay'])
        if len(raw) - len(aligned) != a['dropped']:
            raise ValueError('Runtime reproduction does not match the log')
        if not len(aligned):
            continue
        interp = proc._interpolate(aligned)
        out = proc._blend(interp, anchor)
        cases['naive'].append(max_tick(anchor, proc._interpolate(raw)))
        cases['l2'].append(max_tick(anchor, interp))
        cases['full'].append(max_tick(anchor, out))
        if len(out) > BLEND_TICKS + 5:
            cases['inner'].append(float(np.rad2deg(np.abs(np.diff(out[BLEND_TICKS + 1:, ARM], axis=0)).max())))
    result[Path(path).parent.name] = {
        'events': len(cases['full']),
        **{k: {'median': round(float(np.median(v)), 2), 'p95': round(float(np.percentile(v, 95)), 2),
               'max': round(float(np.max(v)), 2)} for k, v in cases.items()},
    }

DATA.parent.mkdir(parents=True, exist_ok=True)
DATA.write_text(json.dumps(result, indent=1, ensure_ascii=False))
print(json.dumps(result, indent=1, ensure_ascii=False))
