"""Render the editable pipeline draw.io source as SVG, without an internal title."""
from pathlib import Path
from html import escape
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[2]
p=ROOT/'site/src/assets/diagrams/ai-worker-auto-record-pipeline.drawio'
r=ET.parse(p); out=['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1240" height="630" viewBox="0 50 1240 630" font-family="Arial, sans-serif"><rect x="0" y="50" width="1240" height="630" fill="white"/>']
for c in r.findall('.//mxCell'):
 s=dict(x.split('=',1) for x in c.get('style','').split(';') if '=' in x);g=c.find('mxGeometry')
 if g is None:continue
 color=s.get('strokeColor','#64748b'); fill=s.get('fillColor','none'); sw=s.get('strokeWidth','1.6'); dash=' stroke-dasharray="6 4"' if s.get('dashed')=='1' else ''
 if c.get('edge'):
  points=[g.find("mxPoint[@as='sourcePoint']"),*g.findall('./Array/mxPoint'),g.find("mxPoint[@as='targetPoint']")]; xy=[(float(n.get('x')),float(n.get('y'))) for n in points]
  pts=' '.join(f'{x},{y}' for x,y in xy);out.append(f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="{sw}"{dash}/>')
  x,y=xy[-1]; px,py=xy[-2];dx=x-px;dy=y-py;length=(dx*dx+dy*dy)**.5;ux,uy=dx/length,dy/length
  out.append(f'<polygon points="{x},{y} {x-9*ux+4*uy},{y-9*uy-4*ux} {x-9*ux-4*uy},{y-9*uy+4*ux}" fill="{color}"/>');continue
 x,y,w,h=[float(g.get(k,'0')) for k in ['x','y','width','height']]
 if 'image' in s:
  src=s['image'].replace('data:image/svg+xml,','data:image/svg+xml;base64,').replace('data:image/png,','data:image/png;base64,');out.append(f'<image x="{x}" y="{y}" width="{w}" height="{h}" xlink:href="{escape(src,quote=True)}"/>')
 elif c.get('value'):
  lines=c.get('value').replace('\\n','\n').splitlines();size=float(s.get('fontSize','13'));left=s.get('align')=='left';tx=x if left else x+w/2;anchor='start' if left else 'middle';ty=y+h/2-(len(lines)-1)*size*.65
  for j,line in enumerate(lines):out.append(f'<text x="{tx}" y="{ty+j*size*1.3}" text-anchor="{anchor}" dominant-baseline="central" font-size="{size}" font-weight="{700 if s.get("fontStyle")=="1" else 400}" fill="{s.get("fontColor","#334155")}">{escape(line)}</text>')
 else:
  out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{s.get("arcSize","8")}" fill="{fill}" stroke="{color}" stroke-width="{sw}"{dash}/>')
out.append('</svg>');p.with_suffix('.svg').write_text('\n'.join(out))
