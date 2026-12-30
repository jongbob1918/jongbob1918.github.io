// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
import sharp from "sharp";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { dir, cat, pixels } from "./ch09_cat.mjs";
const mint = "#83efda",
  gold = "#ffda84",
  white = "#f5f5f5",
  gray = "#92979b";
function ease(x) {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
}
const first = 9, distance = 12, last = first + distance;
const cellX = n => 64 + (n - 0.5) * 24;
const subscript = n => String(n).replace(/\d/g, d => "₀₁₂₃₄₅₆₇₈₉"[d]);

function frame(t, poster = false) {
  const ramp = (start, duration) => ease((t - start) / duration);
  const right = poster ? 1 : ramp(3.8, 1.95) - ramp(10.45, 1.55);
  const offset = distance * right;
  const before = poster ? 1 : ramp(0.75, 0.45) - ramp(3.55, 0.35)
    + ramp(8.25, 0.5) - ramp(10.35, 0.35);
  const after = poster ? 1 : ramp(5.65, 0.4) - ramp(10.35, 0.35);
  const grid = poster ? 1 : ramp(0.25, 0.65) - ramp(11.55, 0.45);
  let s =
    '<svg width="1600" height="864" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><rect width="1600" height="864" fill="black"/><defs><clipPath id="photo"><rect x="64" y="176" width="576" height="576"/></clipPath></defs>';
  function text(x, y, str, size = 46, color = white, opacity = 1) {
    s +=
      '<text x="' +
      x +
      '" y="' +
      y +
      '" fill="' +
      color +
      '" font-family="Liberation Serif" font-size="' +
      size +
      '" text-anchor="middle" opacity="' +
      opacity +
      '">' +
      str +
      "</text>";
  }
  function path(d, color, width = 3, opacity = 1, extra = "") {
    s +=
      '<path d="' +
      d +
      '" stroke="' +
      color +
      '" stroke-width="' +
      width +
      '" fill="none" opacity="' +
      opacity +
      '" ' +
      extra +
      "/>";
  }
  function circle(x, y, r, fill, stroke, opacity = 1) {
    s +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      fill +
      '" stroke="' +
      stroke +
      '" stroke-width="3" opacity="' +
      opacity +
      '"/>';
  }
  text(352, 66, "Image");
  text(968, 66, "Input");
  text(1440, 66, "Hidden");
  s += '<g clip-path="url(#photo)"><rect x="64" y="176" width="576" height="576" fill="#151a20"/>';
  for (const [im, opacity] of [
    [cat, 1],
    [pixels, grid * 0.48],
  ]) {
    s +=
      '<image x="' +
      (64 + 24 * offset) +
      '" y="' +
      176 +
      '" width="576" height="576" opacity="' +
      opacity +
      '" xlink:href="data:image/png;base64,' +
      im.toString("base64") +
      '"/>';
  }
  for (let i = 1; i < 24; i++) {
    const x = 64 + 24 * i, y = 176 + 24 * i;
    path(`M64 ${y}h576M${x} 176v576`, "#111", 1.4, 0.65 * grid);
    path(`M64 ${y}h${24 * offset}`, "#49545f", 1.4, 0.65 * grid);
    if (i <= offset) path(`M${x} 176v576`, "#49545f", 1.4, 0.65 * grid);
  }
  s += "</g>";
  path("M64 176h576v576H64Z", gray, 2);
  function cell(n, color, opacity) {
    s += `<rect x="${cellX(n) - 12}" y="176" width="24" height="24" fill="${color}" fill-opacity=".32" stroke="${color}" stroke-width="4" opacity="${opacity}"/>`;
  }
  // Keep the original pixel marked while the ear moves across the fixed grid.
  const moved = ease(offset);
  cell(first, gold, grid);
  cell(first + offset, mint, grid * moved);
  const column = first + offset;
  text(32, 200, 1, 38, white, grid);
  for (const tick of [1, 5, 13, 17, 21, 24]) {
    const visible = ease((Math.abs(tick - column) - 1.7) / 1.1);
    text(cellX(tick), 125, tick, 33, gray, grid * visible);
  }
  text(cellX(first), 125, first, 44, gold, grid);
  text(cellX(column), 125, Math.round(column), 44, mint, grid * ease((offset - 2) / 2));
  text(352, 814, "24 × 24", 40, white, 1 - grid);
  text(352, 814, `Row 1, Column ${Math.round(column)}`, 43, white, grid);
  const hidden = [216, 324, 432, 540, 648];
  const target = hidden[2];
  for (const y0 of [148, 302, 548, 702]) {
    for (const y1 of hidden) {
      path(`M968 ${y0}L1440 ${y1}`, "#45494c", 2);
    }
  }
  for (const [y0, label] of [
    [148, "x₁"],
    [702, "x₅₇₆"],
  ]) {
    circle(968, y0, 25, "black", white);
    text(873, y0 + 12, label, 40, white);
  }
  for (const y0 of [225, 425, 625])
    for (let j = -1; j <= 1; j++) circle(968, y0 + j * 14, 2.3, white, white);
  for (const [cy, index, color, op, start] of [
    [302, first, gold, before, 1.2],
    [548, last, mint, after, 5.95],
  ]) {
    const progress = poster || t >= 8.25 ? 1 : ramp(start, 0.82);
    const weight = poster || t >= 8.25 ? 1 : ramp(start + 0.82, 0.6);
    const px = cellX(index);
    const num = subscript(index);
    const line = index === first
      ? `M${px} 172V166Q${px} 148 ${px + 18} 148H676Q708 148 708 180V270Q708 302 740 302H928`
      : `M${px + 16} 188H646Q674 188 674 216V520Q674 548 702 548H928`;
    const reveal = len => `stroke-dasharray="${len} 1600"`;
    const dash = reveal(progress * (index === first ? 810 : 700));
    path(line, "black", 7, op, dash);
    path(line, color, 3.5, op, dash);
    path(`M913 ${cy - 11}l15 11 -15 11`, color, 3, op * ease((progress - 0.94) / 0.06));
    path(`M968 ${cy}L1440 ${target}`, color, 4, op, reveal(weight * 490));
    circle(968, cy, 26, "black", gray);
    circle(968, cy, 26, index === first ? "#3c3018" : "#163a34", color, op * progress);
    text(862, cy - 19, "x" + num, 43, gray);
    text(862, cy - 19, "x" + num, 43, color, op * progress);
    const ty = cy === 302 ? 386 : 483;
    s += `<rect x="1192" y="${ty - 34}" width="86" height="51" rx="10" fill="black"/>`;
    text(1235, ty, "w" + num, 46, gray);
    text(1235, ty, "w" + num, 46, color, op * weight);
  }
  for (const y1 of hidden) {
    circle(1440, y1, 26, "#171717", white);
  }
  return sharp(Buffer.from(s + "</svg>"));
}
await frame(8, true)
  .webp({ quality: 95 })
  .toFile(dir + "/ear-position.webp");
const video = spawn(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "rawvideo",
    "-pixel_format",
    "rgb24",
    "-video_size",
    "1600x864",
    "-framerate",
    "30",
    "-i",
    "pipe:0",
    "-metadata",
    "comment=Photo: Erik-Jan Leusink, CC0. https://commons.wikimedia.org/wiki/File:Cat_resting_on_a_couch_(Unsplash).jpg",
    "-c:v",
    "libx264",
    "-threads",
    "5",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    dir + "/ear-position.mp4",
  ],
  { stdio: ["pipe", "ignore", "inherit"] },
);
const exit = once(video, "close");
for (let i = 0; i < 360; i += 4) {
  const frames = await Promise.all(
    [0, 1, 2, 3].map((offset) =>
      frame((i + offset) / 30).removeAlpha().raw().toBuffer(),
    ),
  );
  for (const rgb of frames) {
    if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
  }
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
