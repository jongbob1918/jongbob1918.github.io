"""AI Worker GR00T 추론 흐름도를 draw.io 원본(.drawio)과 SVG로 만든다.

GR00T N1.7 → 제어 루프(L2 정렬 → 선형 보간 → 선형 블렌딩) → AI Worker.
제어 단계는 cyclo_intelligence ActionChunkProcessor, 주기는 현재 15 Hz / 100 Hz 설정을 따른다.
스타일은 ai-worker-auto-record-pipeline.drawio와 맞춘다.

실행: python3 scripts/figures/ai_worker_inference_drawio.py
출력: site/src/assets/diagrams/ai-worker-inference-setup.{drawio,svg}
  .drawio는 draw.io에서 수정하는 원본, .svg는 같은 좌표로 그린 렌더링용 사본이다.
이미지: SVG를 2배율로 캡처해 webp로 변환한다.
  google-chrome --headless=new --hide-scrollbars --force-device-scale-factor=2 --window-size=1240,320 \\
    --screenshot=out.png site/src/assets/diagrams/ai-worker-inference-setup.svg
위치: assets/images/ai-worker-inference-setup.webp
"""
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "site/src/assets/diagrams/ai-worker-inference-setup.drawio"
SVG = ROOT / "site/src/assets/diagrams/ai-worker-inference-setup.svg"

W, H = 1240, 320
FONT = "Noto Sans CJK KR"
BLUE, BLUE_FILL, BLUE_DARK = "#2563eb", "#eff6ff", "#1e3a8a"
GRAY, GRAY_FILL = "#94a3b8", "#f1f5f9"
INK, TEXT, MUTED = "#334155", "#475569", "#64748b"

cells = []
svg = []  # 같은 좌표로 그린 SVG. draw.io 없이 webp를 만들 때 쓴다.


def vertex(x, y, w, h, style, value=""):
    cells.append(
        f'<mxCell id="c{len(cells) + 2}" value={quoteattr(value)} style={quoteattr(style)} vertex="1" parent="1">'
        f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
    )


def box(x, y, w, h, fill, stroke, width=2, dashed=False, arc=12):
    style = f"rounded=1;arcSize={arc};absoluteArcSize=1;fillColor={fill};strokeColor={stroke};strokeWidth={width};"
    if dashed:
        style += "dashed=1;dashPattern=6 4;"
    vertex(x, y, w, h, style)
    dash = ' stroke-dasharray="6 4"' if dashed else ""
    svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{arc}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"{dash}/>')


def text(x, y, w, h, value, size=13, color=TEXT, bold=False):
    vertex(
        x, y, w, h,
        f"text;html=0;whiteSpace=wrap;align=center;verticalAlign=middle;fontFamily={FONT};"
        f"fontSize={size};fontColor={color};fontStyle={1 if bold else 0};strokeColor=none;fillColor=none;",
        value,
    )
    svg.append(
        f'<text x="{x + w / 2}" y="{y + h / 2}" dominant-baseline="central" text-anchor="middle" '
        f'font-size="{size}" font-weight="{700 if bold else 400}" fill="{color}">{escape(value)}</text>'
    )


def arrow(x1, y1, x2, y2, color=BLUE, width=2.2):
    style = f"edgeStyle=none;rounded=0;html=1;endArrow=block;endFill=1;strokeColor={color};strokeWidth={width};"
    cells.append(
        f'<mxCell id="c{len(cells) + 2}" style={quoteattr(style)} edge="1" parent="1">'
        f'<mxGeometry relative="1" as="geometry"><mxPoint x="{x1}" y="{y1}" as="sourcePoint"/>'
        f'<mxPoint x="{x2}" y="{y2}" as="targetPoint"/></mxGeometry></mxCell>'
    )
    # draw.io block 화살촉(길이 ≈ 6 + 선 두께)을 흉내 낸다.
    dx, dy = x2 - x1, y2 - y1
    n = (dx * dx + dy * dy) ** 0.5
    ux, uy = dx / n, dy / n
    L, Wd = 7 + width * 1.5, 4 + width
    bx, by = x2 - ux * L, y2 - uy * L
    svg.append(f'<line x1="{x1}" y1="{y1}" x2="{bx}" y2="{by}" stroke="{color}" stroke-width="{width}"/>')
    svg.append(f'<polygon points="{x2},{y2} {bx - uy * Wd},{by + ux * Wd} {bx + uy * Wd},{by - ux * Wd}" fill="{color}"/>')


def node(x, name, detail, fill, stroke, name_color, width=2):
    box(x, BY, BW, BH, fill, stroke, width)
    text(x, BY + 22, BW, 28, name, 19, name_color, True)
    text(x, BY + 54, BW, 22, detail, 13, TEXT)


def flow_label(x1, x2, lx1, lx2, above, below):
    """x1→x2 화살표. 라벨은 제어 루프 점선과 겹치지 않게 lx1~lx2 구간 가운데에 둔다."""
    arrow(x1, MID, x2, MID)
    text(lx1, MID - 34, lx2 - lx1, 24, above, 13, BLUE, True)
    text(lx1, MID + 10, lx2 - lx1, 24, below, 13, BLUE, True)


box(0, 0, W, H, "#ffffff", "none", 0, arc=0)
text(0, 16, W, 40, "GR00T Inference Pipeline", 26, INK, True)

BW, BH, BY = 150, 100, 170
MID = BY + BH / 2
G1, GS, GL = 140, 36, 160
X0 = (W - (5 * BW + G1 + 2 * GS + GL)) / 2
xs = [X0]
for gap in (G1, GS, GS, GL):
    xs.append(xs[-1] + BW + gap)

pad = 18
# 제어 루프 묶음
box(xs[1] - pad, BY - 48, 3 * BW + 2 * GS + 2 * pad, BH + 48 + pad, BLUE_FILL, BLUE, 1.6, dashed=True)
text(xs[1] - pad, BY - 44, 3 * BW + 2 * GS + 2 * pad, 30, "제어 루프", 16, BLUE_DARK, True)

# 입력
box(xs[0], 82, BW, 40, "#ffffff", GRAY, 1.4, dashed=True, arc=8)
text(xs[0], 82, BW, 40, "작업 지시 + 관측값", 13, TEXT)
arrow(xs[0] + BW / 2, 122, xs[0] + BW / 2, BY, MUTED, 1.8)

node(xs[0], "GR00T N1.7", "VLA", BLUE_FILL, BLUE, BLUE_DARK)
node(xs[1], "L2 정렬", "접합 지점", "#ffffff", BLUE, BLUE_DARK)
node(xs[2], "선형 보간", "100 Hz로", "#ffffff", BLUE, BLUE_DARK)
node(xs[3], "선형 블렌딩", "첫 0.2초", "#ffffff", BLUE, BLUE_DARK)
node(xs[4], "AI Worker", "Isaac Lab", GRAY_FILL, GRAY, INK, 1.6)

flow_label(xs[0] + BW, xs[1], xs[0] + BW, xs[1] - pad, "16스텝 청크", "15 Hz")
arrow(xs[1] + BW, MID, xs[2], MID)
arrow(xs[2] + BW, MID, xs[3], MID)
flow_label(xs[3] + BW, xs[4], xs[3] + BW + pad, xs[4], "관절 명령", "100 Hz (ROS 2)")

xml = (
    '<mxfile host="app.diagrams.net">\n  <diagram id="inference-setup" name="Inference">\n'
    f'    <mxGraphModel grid="1" gridSize="10" guides="1" connect="1" arrows="1" page="1" pageScale="1" '
    f'pageWidth="{W}" pageHeight="{H}" background="#FFFFFF" math="0" shadow="0">\n'
    '      <root>\n        <mxCell id="0"/>\n        <mxCell id="1" parent="0"/>\n'
    + "".join(f"        {c}\n" for c in cells)
    + "      </root>\n    </mxGraphModel>\n  </diagram>\n</mxfile>\n"
)
OUT.write_text(xml, encoding="utf-8")
SVG.write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
    f'font-family="{FONT}, sans-serif">\n' + "\n".join(svg) + "\n</svg>\n",
    encoding="utf-8",
)
print(f"wrote {OUT.relative_to(ROOT)}, {SVG.relative_to(ROOT)}")
