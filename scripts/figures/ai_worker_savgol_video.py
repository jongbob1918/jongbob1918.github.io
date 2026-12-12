"""Make a paired, normal-speed viewport video aligned to each run's first command.

Run ai_worker_savgol_trial.py first, then pass the experiment directory here.
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
source = Path(sys.argv[1])
d = json.loads((ROOT / 'assets/data/ai-worker-savgol-trial.json').read_text())
duration = min(run['command_time_s'][-1] for run in d['runs'].values())
command = ['ffmpeg', '-hide_banner', '-loglevel', 'error']
for mode in ('off', 'on'):
    capture = json.loads((source / f'{mode}_100hz_capture.json').read_text())
    offset = d['runs'][mode]['start_wall_time'] - capture['start_wall_time']
    command += ['-ss', str(offset), '-i', str(source / f'{mode}_100hz_screen.mp4')]
filters = []
for index, label in enumerate(('OFF', 'ON')):
    filters.append(f'[{index}:v]crop=620:510:200:0,setpts=PTS-STARTPTS,'
                   f'drawtext=text=\'Smoothing {label}\':x=16:y=14:fontsize=24:'
                   f'fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=8[v{index}]')
filters.append('[v0][v1]hstack=inputs=2[out]')
video = ROOT / 'assets/videos/ai-worker-savgol-trial.mp4'
command += ['-filter_complex', ';'.join(filters), '-map', '[out]', '-t', str(duration),
            '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt',
            'yuv420p', '-movflags', '+faststart', '-y', str(video)]
subprocess.run(command, check=True)
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-ss', '5', '-i', str(video),
                '-frames:v', '1', '-y', str(ROOT / 'assets/images/ai-worker-savgol-trial-poster.webp')], check=True)
