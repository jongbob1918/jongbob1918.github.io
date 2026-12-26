// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir, pixels, small } from "./ch09_cat.mjs";

const gold = "#ffda84", mint = "#83efda";
const output = dir + "/mlp-cnn";
const gray = await sharp(small).greyscale().raw().toBuffer();
const photo = (await sharp(cat).composite([{ input: await sharp(pixels)
  .ensureAlpha(0.38).png().toBuffer() }]).jpeg({ quality: 96 }).toBuffer()).toString("base64");
const top = 160, left = 112, right = 912;
const grid = Array.from({ length: 23 }, (_, i) =>
  `M0 ${24*(i+1)}h576M${24*(i+1)} 0v576`).join("");

function ease(x) {
  x = Math.max(0, Math.min(x, 1));
  return x * x * (3 - 2 * x);
}

function frame(t) {
  const ramp = (start, duration) => ease((t - start) / duration);
  // Start on the ear, shift the photo by half its width, then scan the same row.
  const shift = 12 * (ramp(3.1, 1.5) - ramp(10.8, 1.2));
  const col = 7 + Math.min(12, Math.max(0, Math.floor((t - 4.85) / 0.28)));
  const focus = ramp(0.3, 0.6) - ramp(10.4, 0.4);
  const lens = ramp(0.8, 0.5) - ramp(2.85, 0.25) + ramp(4.6, 0.25);
  const moved = t > 4.6;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="864">
    <defs>
      <clipPath id="bounds"><rect width="576" height="576"/></clipPath>
      <image id="cat" width="576" height="576" xlink:href="data:image/jpeg;base64,${photo}"/>
    </defs>
    <rect width="1600" height="864" fill="black"/>`;
  function label(x, y, text, color = "#f5f5f5", size = 48) {
    svg += `<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-family="Liberation Serif" font-size="${size}">${text}</text>`;
  }
  function path(d, color, width, opacity = 1) {
    svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"/>`;
  }
  label(400, 70, "MLP");
  label(1200, 70, "CNN");
  label(400, 815, "24 × 24 = 576", gold);
  label(1200, 815, "3 × 3 = 9", mint);
  for (const x of [left, right]) {
    svg += `<g transform="translate(${x} ${top})">
      <g clip-path="url(#bounds)">
        <rect width="576" height="576" fill="#151a20"/>
        <use xlink:href="#cat" x="${24 * shift}"/>
      </g>`;
    path(grid, "#13171a", 1.5, 0.6);
    path("M0 0h576v576H0Z", "#93999e", 2);
    svg += "</g>";
  }

  // All 576 connections are present at once. Track one of them as in ear-position.
  svg += `<g transform="translate(${left} ${top})" opacity="${focus}">`;
  path(grid, gold, 1.6, 0.38 + 0.42 * (1 - ramp(1, 0.9)));
  path("M0 0h576v576H0Z", gold, 6);
  const ear = 24 * (8 + shift);
  svg += `<rect x="${ear}" width="24" height="24" stroke="${gold}" stroke-width="5" fill="${gold}" fill-opacity=".55"/>
    <g opacity="${1 - ramp(2.9, 0.2) + ramp(4.6, 0.2)}">`;
  label(ear + 12, -26, moved ? "w₂₁" : "w₉", gold, 46);
  svg += "</g></g>";

  // Keep the filter coefficients fixed while the pixels under them change.
  const x = right + 24 * col;
  const cx = 1150 + (col - 7) * 9, cy = 515;
  svg += `<g opacity="${focus}">
    <path d="M${right} ${top}h576v576h-576Z M${x} ${top}h72v72h-72Z" fill-rule="evenodd" fill="black" opacity=".48"/>
    <g transform="translate(${x} ${top})">`;
  path("M0 0h72v72H0Z", mint, 6);
  path("M24 0v72M48 0v72M0 24h72M0 48h72", mint, 2);
  svg += `</g><g opacity="${lens}">
    <rect x="${x+24}" y="${top}" width="24" height="24" fill="${mint}" fill-opacity=".65"/>`;
  label(x + 36, top - 26, "k₂", mint, 46);
  for (const side of [-1, 1])
    path(`M${x + 36 + side*36} ${top + 72}L${cx + side*123} ${cy - 90}`, mint, 3);
  svg += `<g transform="translate(${cx} ${cy})">`;
  path("M104 104l85 85", "#061613", 32);
  path("M104 104l85 85", mint, 21);
  svg += `<circle r="158" fill="#061613" stroke="${mint}" stroke-width="7"/>`;
  for (let i = 0; i < 9; i++) {
    const row = Math.floor(i/3), dx = i%3;
    const source = col + dx - (moved ? 12 : 0);
    const value = source < 0 ? 0 : gray[row*24 + source];
    const u = (dx - 1)*70, v = (row - 1)*70;
    const fill = i === 1 ? mint : `rgb(${value},${value},${value})`;
    svg += `<rect x="${u-35}" y="${v-35}" width="70" height="70" fill="${fill}" stroke="${mint}" stroke-width="2"/>`;
    label(u, v+13, "k" + "₁₂₃₄₅₆₇₈₉"[i], i === 1 ? "#061613" : "white", 42);
  }
  return sharp(Buffer.from(svg + "</g></g></g></svg>"));
}

await frame(2).webp({ quality: 95 }).toFile(output + ".webp");
const video = spawn("ffmpeg", [
  "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
  "-video_size", "1600x864", "-framerate", "30", "-i", "pipe:0",
  "-metadata", "comment=Photo: Erik-Jan Leusink, CC0. https://commons.wikimedia.org/wiki/File:Cat_resting_on_a_couch_(Unsplash).jpg",
  "-c:v", "libx264", "-threads", "5", "-crf", "16", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", output + ".mp4",
], { stdio: ["pipe", "ignore", "inherit"] });
const exit = once(video, "close");
for (let i = 0; i < 360; i++) {
  const rgb = await frame(i / 30).removeAlpha().raw().toBuffer();
  if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
