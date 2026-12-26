// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
// References: CS231n Convolution Demo and Goodfellow et al., Deep Learning, Fig. 9.5.
// https://cs231n.github.io/convolutional-networks/ | https://www.deeplearningbook.org/contents/convnets.html
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir, small } from "./ch09_cat.mjs";

const fps = 30, seconds = 12;
const output = dir + "/weight-sharing";
const gray = await sharp(small).greyscale().raw().toBuffer();
const side = 504, pitch = side / 24, top = 158;
const photo = (await sharp(cat).resize(side).jpeg({ quality: 96 }).toBuffer()).toString("base64");
const white = "#f5f5f5", mint = "#83efda", gold = "#ffda84", dim = "#a1aab2";
const colors = [gold, mint, dim];
// A hand-set horizontal difference filter, one grayscale channel, zero bias.
const kernel = [-1, 1, 0, -1, 1, 0, -1, 1, 0];

function sample(center, shift) {
  const ear = 9 + shift;
  const image = Array.from(gray, (_, i) => i % 24 < shift ? 0 : gray[i - shift]);
  const patch = kernel.map((_, i) => image[ear - 2 + i % 3 + 24 * Math.floor(i / 3)]);
  const rows = [0, 1, 2].map(row => {
    const base = row * 3;
    return [0, 1, 2].reduce((sum, j) => sum + patch[base+j] * kernel[base+j], 0);
  });
  return { center, shift, ear, patch, rows, total: rows.reduce((a, b) => a + b, 0) };
}
const views = [sample(308, 0), sample(1292, 12)];
assert.deepEqual(views[0].patch, views[1].patch);
assert.equal(views[0].total, 84);

function frame(t) {
  function ramp(start, duration = 0.4) {
    const p = Math.max(0, Math.min(1, (t - start) / duration));
    return p * p * (3 - 2 * p);
  }
  const fade = 1 - ramp(11.35, 0.65);
  const zoom = ramp(1.05, 0.85);
  const sum = ramp(8.55);
  const focus = [0, 1, 2].map(i => ramp(3.05 + 1.8*i, 0.22) - ramp(4.62 + 1.8*i, 0.22));
  const active = Math.max(...focus);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="864">
    <defs>
      <image id="photo" width="${side}" height="${side}" xlink:href="data:image/jpeg;base64,${photo}"/>
      <clipPath id="bounds"><rect width="${side}" height="${side}"/></clipPath>
    </defs>
    <rect width="1600" height="864" fill="black"/>`;
  function label(x, y, value, size = 48, fill = white, opacity = 1) {
    svg += `<text x="${x}" y="${y}" font-family="Liberation Serif" text-anchor="middle" font-size="${size}" fill="${fill}" opacity="${opacity}">${value}</text>`;
  }
  function line(d, stroke, width = 3, opacity = 1) {
    svg += `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" opacity="${opacity}"/>`;
  }
  function matrix(cx, values, weights) {
    const width = 96;
    for (const [i, value] of values.entries()) {
      const col = i % 3, row = Math.floor(i / 3);
      const x = cx + (col - 1) * width, y = 461 + (row - 1) * width;
      const alpha = 1 - (active - focus[row]) * 0.6;
      const color = colors[col];
      const fill = ["#362b15", "#103630", "#191e24"][col];
      svg += `<rect x="${x-48}" y="${y-48}" width="96" height="96" fill="${fill}" stroke="#727b82" stroke-width="2"/>`;
      label(x, y + 17, value === -1 ? "−1" : value, 52, color, alpha);
    }
    line(`M${cx-144} 317h288v288h-288Z`, weights ? white : mint, 4);
    for (let i = 0; i < 3; i++)
      line(`M${cx-144} ${317 + i*width}h288v96h-288Z`, white, 5, focus[i]);
  }

  for (const {center, shift, ear, patch, rows, total} of views) {
    const left = center - side / 2, x = left + (ear - 2) * pitch;
    const mid = x + 1.5 * pitch;
    label(center, 62, shift ? "Shifted" : "Original", 50);
    svg += `<g transform="translate(${left} ${top})" clip-path="url(#bounds)">
      <rect width="${side}" height="${side}" fill="#151a20"/>
      <use xlink:href="#photo" x="${shift * pitch}"/>`;
    for (let i = 1; i < 24; i++)
      line(`M0 ${i*pitch}h${side}M${i*pitch} 0v${side}`, i <= shift ? "#475058" : "#13171a", 1.5, 0.46);
    svg += "</g>";
    line(`M${left} ${top}h${side}v${side}h-${side}Z`, dim, 2);
    svg += `<g opacity="${ramp(0.2)*fade}">
      <path d="M${left} ${top}h${side}v${side}h-${side}Z M${x} ${top}h63v63h-63Z" fill-rule="evenodd" fill="black" opacity="${zoom*0.43}"/>`;
    label(mid, 132, ear, 46, mint);
    line(`M${x} ${top}h63v63h-63Z`, mint, 5);
    for (let i = 1; i < 3; i++)
      line(`M${x+i*pitch} ${top}v63M${x} ${top+i*pitch}h63`, mint, 2);
    svg += `<rect x="${x+pitch}" y="${top}" width="21" height="21" fill="${mint}" opacity=".55"/>`;
    // Expand the selected patch. The two crops use identical matrix coordinates.
    const scale = 63/288 + (1-63/288)*zoom;
    const dx = mid + (center-mid)*zoom, dy = top+31.5+(461-top-31.5)*zoom;
    for (const sign of [-1, 1])
      line(`M${mid+31.5*sign} ${top+63}L${dx+144*sign*scale} ${dy-144*scale}`, mint, 3, zoom);
    svg += `<g transform="translate(${dx} ${dy}) scale(${scale}) translate(${-center} -461)" opacity="${zoom}">`;
    matrix(center, patch, false);
    svg += "</g>";
    for (let i = 0; i < 3; i++) {
      const alpha = focus[i] * ramp(3.35 + 1.8*i, 0.24);
      label(center, 772, `${patch[3*i+1]} − ${patch[3*i]} = ${rows[i]}`, 52, white, alpha);
    }
    label(center, 757, rows.join(" + "), 47, white, sum);
    label(center, 825, "= " + total, 58, mint, sum);
    svg += "</g>";
  }
  svg += `<g opacity="${ramp(1.95,0.55)*fade}">`;
  label(800, 245, "Shared filter", 50);
  matrix(800, kernel, true);
  for (const sign of [-1, 1]) {
    const head = 800 + sign*312;
    line(`M${800+sign*174} 461H${head}m${-sign*20} -18l${sign*20} 18 ${-sign*20} 18`, mint, 4);
  }
  svg += "</g></svg>";
  return sharp(Buffer.from(svg));
}

await frame(10).webp({ quality: 95 }).toFile(output + ".webp");
const video = spawn("ffmpeg", [
  "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
  "-video_size", "1600x864", "-framerate", String(fps), "-i", "pipe:0",
  "-metadata", "comment=Photo: Erik-Jan Leusink, CC0. https://commons.wikimedia.org/wiki/File:Cat_resting_on_a_couch_(Unsplash).jpg",
  "-c:v", "libx264", "-threads", "5", "-crf", "16", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", output + ".mp4",
], { stdio: ["pipe", "ignore", "inherit"] });
const exit = once(video, "close");
for (let i = 0; i < seconds * fps; i += 4) {
  const frames = await Promise.all([0, 1, 2, 3].map(offset =>
    frame((i + offset) / fps).removeAlpha().raw().toBuffer(),
  ));
  for (const rgb of frames) if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
