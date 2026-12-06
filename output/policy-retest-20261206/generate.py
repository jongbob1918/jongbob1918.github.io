import json
from pathlib import Path
import yaml
ROOT = Path('/home/jm0623/dev_ws/jongbob1918.github.io')
WS = Path('/home/jm0623/dev_ws/sw_jongbob_secret_repo/cyclo_intelligence/docker/workspace')
OUT = Path(__file__).resolve().parent
positions = yaml.safe_load((WS/'graspnet_retest_20261206/655_15fps_100hz_savgol_off/final/positions.yaml').read_text())['positions']
d = {'control_hz':100, 'action_hz':15, 'savgol_window':0, 'repeats':3,
     'x':sorted({p[0] for p in positions.values()}), 'y':sorted({p[1] for p in positions.values()}), 'grids':{}, 'sources':{}, 'trials':{}}
for label, folder, expected in [('GraspNet','graspnet_retest_20261206',84),('CenterPose','centerpose_retest_20261206',97)]:
    source = WS/folder/'grasp_rescore.json'
    score = json.loads(source.read_text())
    trials = score['trials']
    assert len(trials) == 120
    assert len({(t['position'],t['repeat']) for t in trials}) == 120
    grid = [[0]*8 for _ in range(5)]
    for name, xy in positions.items():
        group = [t for t in trials if t['position']==name]
        assert len(group)==3
        grid[d['x'].index(xy[0])][d['y'].index(xy[1])] = sum(t['success'] for t in group)
    assert sum(map(sum,grid)) == expected
    d['grids'][label] = grid
    d['sources'][label] = str(source)
    d['trials'][label] = trials
    print(label, expected, grid)
(OUT/'data.json').write_text(json.dumps(d,indent=2)+'\n')
code = (ROOT/'scripts/figures/ai_worker_policy_return_grid.py').read_text()
code = code.replace("ROOT = Path(__file__).resolve().parents[2]", f'ROOT = Path({str(ROOT)!r})')
code = code.replace("DATA = ROOT / 'assets/data/ai-worker-policy-return-grid.json'",f'DATA = Path({str(OUT / "data.json")!r})')
code = code.replace("IMAGE = ROOT / 'assets/images/ai-worker-policy-return-grid.webp'",f'IMAGE = Path({str(OUT / "heatmap.webp")!r})')
code = code.replace("ax.set_title(label, loc='left', fontsize=15)", "ax.text(0, 1.085, label, transform=ax.transAxes, ha='left', fontsize=15)")
code += f'\nImage.open(buffer).save({str(OUT / "heatmap.png")!r})\n'
exec(compile(code,'render_retest','exec'))
