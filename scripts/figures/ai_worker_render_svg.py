"""Render AI Worker SVG sources through Chrome and encode the rendered images as WebP."""
from pathlib import Path
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
for stem in ['ai-worker-auto-record-pipeline','ai-worker-auto-record-architecture','ai-worker-inference-setup']:
    src=ROOT/'site/src/assets/diagrams'/f'{stem}.svg';node=ET.parse(src).getroot();w,h=int(node.get('width')),int(node.get('height'))
    with tempfile.TemporaryDirectory() as tmp:
        png=Path(tmp)/'render.png'
        subprocess.run(['google-chrome','--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--no-default-browser-check',f'--user-data-dir={tmp}/profile','--force-device-scale-factor=2',f'--window-size={w},{h}',f'--screenshot={png}',src.as_uri()],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        Image.open(png).convert('RGB').save(ROOT/'assets/images'/f'{stem}.webp','WEBP',quality=94)
