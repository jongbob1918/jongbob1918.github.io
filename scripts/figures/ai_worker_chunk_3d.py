"""GR00T 청크와 실제 명령을 손끝(end_effector_{l,r}_link) 3D 궤적으로 그린다.

평가 실행(raw_chunks.jsonl + trials.json)에서 위치 10곳의 시도를 골라
- 모델이 낸 16스텝 청크(사용한 스텝 / L2 정렬로 버린 스텝)
- 100 Hz로 실제 보낸 명령
을 URDF 순기구학으로 base_link 좌표의 손끝 위치로 바꾸고(시도마다 그리퍼를 닫은 팔을 선택), 돌려 볼 수 있는 HTML(plotly.js)로 저장한다.

Usage:
  python3 scripts/figures/ai_worker_chunk_3d.py [RUN_DIR] [URDF] [OUT_HTML]
"""
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np

WS = Path('/home/jm0623/dev_ws/sw_jongbob_secret_repo/cyclo_intelligence/docker/workspace')
RUN = Path(sys.argv[1]) if len(sys.argv) > 1 else WS / 'best100_20261130/runs/on_100hz'
URDF = Path(sys.argv[2]) if len(sys.argv) > 2 else WS / 'rosbag2/Task_000655_GreenTea_Fixed40x10_AllOutcomes_MCAP/0/robot.urdf'
OUT = Path(sys.argv[3]) if len(sys.argv) > 3 else Path(__file__).resolve().parents[2] / 'output/ai-worker-chunk-3d.html'

# 5줄 × 8열 격자에서 줄마다 2곳(성공·실패가 섞이도록)
POSITIONS = ['p02', 'p06', 'p10', 'p14', 'p18', 'p21', 'p25', 'p29', 'p33', 'p38']
# 22차원 행동 벡터 인덱스 (modality.json)
IDX = ({f'arm_l_joint{i}': i - 1 for i in range(1, 8)} | {f'arm_r_joint{i}': 7 + i for i in range(1, 8)}
       | {'lift_joint': 18})
GRIPPER = {'l': 7, 'r': 15}
# 병 좌표(positions.yaml)는 world 기준. 로봇은 world (0.948, -0.767)에서 -X를 본다
# (cyclo_lab robot_specs/ffw/sg2/showroom.yaml scene_layout.robot_position) → base = -(world - robot)
ROBOT_XY = np.array([0.9484586069716748, -0.7665428033439339])


def rpy_matrix(r, p, y):
    cr, sr, cp, sp, cy, sy = np.cos(r), np.sin(r), np.cos(p), np.sin(p), np.cos(y), np.sin(y)
    return np.array([[cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr],
                     [sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr],
                     [-sp, cp * sr, cp * cr]])


def axis_angle(axis, q):
    """q: (N,) → (N,3,3) Rodrigues 회전."""
    x, y, z = axis
    c, s = np.cos(q), np.sin(q)
    C = 1 - c
    return np.stack([np.stack([c + x * x * C, x * y * C - z * s, x * z * C + y * s], -1),
                     np.stack([y * x * C + z * s, c + y * y * C, y * z * C - x * s], -1),
                     np.stack([z * x * C - y * s, z * y * C + x * s, c + z * z * C], -1)], -2)


def load_chain(urdf, tip):
    root = ET.parse(urdf).getroot()
    by_child = {j.find('child').get('link'): j for j in root.findall('joint')}
    chain, link = [], tip
    while link in by_child:
        j = by_child[link]
        o = j.find('origin')
        xyz = np.array([float(v) for v in (o.get('xyz', '0 0 0') if o is not None else '0 0 0').split()])
        rpy = [float(v) for v in (o.get('rpy', '0 0 0') if o is not None else '0 0 0').split()]
        a = j.find('axis')
        axis = np.array([float(v) for v in (a.get('xyz') if a is not None else '1 0 0').split()])
        chain.append((j.get('name'), j.get('type'), xyz, rpy_matrix(*rpy), axis / np.linalg.norm(axis)))
        link = j.find('parent').get('link')
    return chain[::-1]


def fk(chain, q22):
    """q22: (N,22) → (N,3) 손끝 위치 (base_link)."""
    q22 = np.atleast_2d(q22)
    n = len(q22)
    R = np.tile(np.eye(3), (n, 1, 1))
    p = np.zeros((n, 3))
    for name, kind, xyz, R0, axis in chain:
        p = p + R @ xyz
        R = R @ R0
        if kind in ('revolute', 'continuous'):
            R = R @ axis_angle(axis, q22[:, IDX[name]])
        elif kind == 'prismatic':
            p = p + (R @ axis) * q22[:, IDX[name]][:, None]
    return p


def main():
    chains = {s: load_chain(URDF, f'end_effector_{s}_link') for s in 'lr'}
    trials = json.loads((RUN / 'trials.json').read_text())
    pos_xy = {}
    for line in (RUN / 'positions.yaml').read_text().splitlines():
        s = line.strip()
        if s.endswith(':') and s[:-1].startswith('p'):
            cur, pos_xy[s[:-1]] = s[:-1], []
        elif s.startswith('- ') and pos_xy:
            pos_xy[cur].append(float(s[2:]))
    pos_xy = {k: (-(np.array(v) - ROBOT_XY)).tolist() for k, v in pos_xy.items() if len(v) == 2}

    picked = []
    for pos in POSITIONS:
        cands = [t for t in trials if t['position'] == pos]
        picked.append(next((t for t in cands if t['success']), cands[0]) if 0 < sum(t['success'] for t in cands) < len(cands) else cands[0])
    windows = [(t['bag_start_s'], t['bag_start_s'] + t['bag_duration_s']) for t in picked]

    def which(ts):
        for i, (a, b) in enumerate(windows):
            if a <= ts <= b:
                return i
        return None

    chunks = [[] for _ in picked]
    cmds = [[] for _ in picked]
    pending_align = []
    with open(RUN / 'raw_chunks.jsonl') as f:
        for line in f:
            r = json.loads(line)
            k = r['kind']
            if k == 'align':
                pending_align.append(r)
            elif k == 'chunk':
                a = pending_align.pop(0)
                i = which(r['t'])
                if i is not None:
                    chunks[i].append((r['t'], np.array(r['raw']), a['dropped']))
            elif k == 'cmd':
                i = which(r['t'])
                if i is not None:
                    cmds[i].append((r['t'], r['q']))

    out = []
    for t, ch, cm in zip(picked, chunks, cmds):
        t0 = t['bag_start_s']
        q = np.array([c[1] for c in cm])
        cmd_t = np.array([c[0] for c in cm]) - t0
        side = max('lr', key=lambda s: (q[:, GRIPPER[s]].max(), np.ptp(fk(chains[s], q), axis=0).sum()))
        chain = chains[side]
        cmd_p = fk(chain, q)
        grip = q[:, GRIPPER[side]]
        close_i = int(np.argmax(grip > 0.5 * grip.max())) if grip.max() > 0.1 else None
        kept, dropped = [], []
        for ts, raw, drop in ch:
            p = fk(chain, raw)
            kept.append({'t': round(ts - t0, 3), 'p': np.round(p[drop:], 4).T.tolist()})
            if drop:
                dropped.append(np.round(p[:drop], 4))
        dropped = np.concatenate(dropped).T.tolist() if dropped else [[], [], []]
        out.append({
            'trial': t['trial'], 'position': t['position'], 'xy': pos_xy[t['position']],
            'success': t['success'], 'arm': {'l': '왼팔', 'r': '오른팔'}[side], 'lift_mm': round(t['max_lift_m'] * 1000, 1),
            'cmd': np.round(cmd_p, 4).T.tolist(), 'cmd_t': np.round(cmd_t, 3).tolist(),
            'close': None if close_i is None else np.round(cmd_p[close_i], 4).tolist(),
            'chunks': kept, 'dropped': dropped,
        })
        print(f"{t['trial']} {side}: chunks={len(ch)} cmds={len(cm)} success={t['success']} "
              f"closest-to-bottle={np.min(np.linalg.norm(cmd_p[:, :2] - pos_xy[t['position']], axis=1)) * 100:.1f}cm")

    meta = {'run': str(RUN), 'model': 'task655_graspnet_150000'}
    html = TEMPLATE.replace('__DATA__', json.dumps(out)).replace('__META__', json.dumps(meta))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html)
    print(OUT)


TEMPLATE = r"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GR00T Chunk 3D</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/plotly.js/2.35.2/plotly.min.js"></script>
<style>
:root{--bg:#fff;--ink:#0f172a;--muted:#64748b;--line:#e2e8f0}
@media (prefers-color-scheme:dark){:root{--bg:#0b1220;--ink:#e2e8f0;--muted:#94a3b8;--line:#1e293b}}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 system-ui,'Noto Sans KR',sans-serif}
header{padding:12px 16px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;border-bottom:1px solid var(--line)}
h1{font-size:16px;margin:0 8px 0 0}
select,label{font:inherit;color:inherit}
select{background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:4px 8px}
.muted{color:var(--muted)}
#plot{width:100%;height:calc(100vh - 110px);min-height:420px}
#time{width:min(420px,90vw)}
</style></head><body>
<header>
 <h1>GR00T 청크 → 손끝 3D 궤적</h1>
 <select id="sel"></select>
 <label>표시 시간 ≤ <span id="tv"></span>s <input id="time" type="range" min="0" max="1" step="0.01" value="1"></label>
 <span class="muted" id="info"></span>
</header>
<div id="plot"></div>
<script>
const D=__DATA__, M=__META__;
const sel=document.getElementById('sel'), time=document.getElementById('time');
sel.add(new Option('전체 10곳: 실제 명령 경로만','all'));
D.forEach((d,i)=>sel.add(new Option(`${d.position} (${d.xy.map(v=>v.toFixed(3)).join(', ')}) ${d.arm} ${d.success?'성공':'실패'} · ${d.trial}`,i)));
const dark=matchMedia('(prefers-color-scheme: dark)').matches, ink=dark?'#e2e8f0':'#0f172a', grid=dark?'#1e293b':'#e2e8f0';
const scene={aspectmode:'data',xaxis:{title:'x 앞 (m)',gridcolor:grid,color:ink},yaxis:{title:'y 왼쪽 (m)',gridcolor:grid,color:ink},zaxis:{title:'z 위 (m)',gridcolor:grid,color:ink}};
let cam=null;
function bottle(d,z){return{type:'scatter3d',mode:'markers',x:[d.xy[0]],y:[d.xy[1]],z:[z],marker:{size:7,color:'#16a34a',symbol:'diamond'},name:'병 위치(xy)',hovertext:d.position}}
function draw(){
  const v=sel.value, tmax=+time.value; let tr=[];
  if(v==='all'){
    const zmin=Math.min(...D.map(d=>Math.min(...d.cmd[2])));
    D.forEach((d,i)=>{
      tr.push({type:'scatter3d',mode:'lines',x:d.cmd[0],y:d.cmd[1],z:d.cmd[2],line:{width:4,color:d.success?'#2563eb':'#dc2626'},name:`${d.position} ${d.arm} ${d.success?'성공':'실패'}`,legendgroup:d.position});
      tr.push({...bottle(d,zmin),showlegend:false,legendgroup:d.position,marker:{size:6,color:d.success?'#2563eb':'#dc2626',symbol:'diamond'}});
    });
    document.getElementById('info').textContent='파랑=성공, 빨강=실패. 마름모는 병 xy(높이는 궤적 최저점에 맞춤). base_link 좌표';
    document.getElementById('tv').textContent='—';
  }else{
    const d=D[+v], T=d.cmd_t[d.cmd_t.length-1], lim=tmax*T;
    document.getElementById('tv').textContent=lim.toFixed(1);
    const n=d.cmd_t.findIndex(t=>t>lim), e=n<0?d.cmd_t.length:n;
    const cs=d.chunks.filter(c=>c.t<=lim);
    // 청크: 하나의 trace에 null로 끊어 넣고 시간으로 색칠
    const X=[],Y=[],Z=[],C=[];
    cs.forEach(c=>{for(let k=0;k<c.p[0].length;k++){X.push(c.p[0][k]);Y.push(c.p[1][k]);Z.push(c.p[2][k]);C.push(c.t)}X.push(null);Y.push(null);Z.push(null);C.push(c.t)});
    tr.push({type:'scatter3d',mode:'lines+markers',x:X,y:Y,z:Z,line:{width:2,color:C,colorscale:'Viridis',cmin:0,cmax:T},marker:{size:1.6,color:C,colorscale:'Viridis',cmin:0,cmax:T,colorbar:{title:'청크 시각(s)',thickness:12,len:.6,tickfont:{color:ink},titlefont:{color:ink}}},name:`청크 사용 스텝 (${cs.length}개)`,hoverinfo:'skip'});
    tr.push({type:'scatter3d',mode:'markers',x:d.dropped[0],y:d.dropped[1],z:d.dropped[2],marker:{size:1.5,color:'#94a3b8',opacity:.5},name:'L2 정렬로 버린 스텝',visible:'legendonly'});
    tr.push({type:'scatter3d',mode:'lines',x:d.cmd[0].slice(0,e),y:d.cmd[1].slice(0,e),z:d.cmd[2].slice(0,e),line:{width:6,color:'#ea580c'},name:'실제 명령 100 Hz',text:d.cmd_t.slice(0,e).map(t=>t.toFixed(2)+'s'),hovertemplate:'%{text}<extra></extra>'});
    if(d.close) tr.push({type:'scatter3d',mode:'markers',x:[d.close[0]],y:[d.close[1]],z:[d.close[2]],marker:{size:6,color:'#000',symbol:'x'},name:'그리퍼 닫힘 명령'});
    tr.push(bottle(d,Math.min(...d.cmd[2])));
    document.getElementById('info').textContent=`${d.arm} · ${d.success?'성공':'실패'} · 최대 들어올림 ${d.lift_mm} mm · 청크 ${d.chunks.length}개`;
  }
  const lay={scene:cam?{...scene,camera:cam}:scene,paper_bgcolor:'rgba(0,0,0,0)',font:{color:ink},margin:{l:0,r:0,t:10,b:0},legend:{x:0,y:1,bgcolor:'rgba(0,0,0,0)'},uirevision:'keep'};
  Plotly.react('plot',tr,lay,{responsive:true,displaylogo:false});
}
sel.onchange=()=>{cam=null;Plotly.purge('plot');draw()};
time.oninput=draw;
draw();
</script></body></html>
"""

if __name__ == '__main__':
    main()
