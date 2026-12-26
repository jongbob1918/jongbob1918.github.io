// Run from the repository root with Node, sharp, ffmpeg, Liberation Serif and Noto Sans CJK KR.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir, pixels, small } from "./ch09_cat.mjs";

const output = dir + "/mlp-cnn";
const width = 1600, height = 1280, fps = 30;
const gold = "#ffda84", mint = "#83efda", white = "#f5f5f5";
const values = await sharp(small).greyscale().raw().toBuffer();
const photo = (await sharp(cat).composite([{ input: await sharp(pixels)
  .ensureAlpha(0.38).png().toBuffer() }]).jpeg({ quality: 96 }).toBuffer()).toString("base64");
const cell = 20, side = 24 * cell;
const grid = (count, step) => Array.from({ length: count - 1 }, (_, i) =>
  `M0 ${step*(i+1)}h${step*count}M${step*(i+1)} 0v${step*count}`).join("");
const sub = n => String(n).replace(/\d/g, d => "₀₁₂₃₄₅₆₇₈₉"[d]);

// Shift the image by 12 pixels, pause, then scan the first row with a fixed kernel.
function stage(i) {
  const steps = (start, interval) => Math.min(12, Math.max(0, Math.floor((i-start)/interval)));
  return steps(84, 5) + steps(150, 8);
}

function frame(state) {
  const shift = Math.min(12, state);
  const scan = Math.max(0, state - 12);
  const ear = 9 + shift;
  const matched = shift === scan;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">
    <defs>
      <clipPath id="bounds"><rect width="${side}" height="${side}"/></clipPath>
      <image id="cat" width="${side}" height="${side}" xlink:href="data:image/jpeg;base64,${photo}"/>
    </defs>
    <rect width="100%" height="100%" fill="black"/>`;
  function label(x, y, text, size, color = white, math = false) {
    svg += `<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-family="${math ? "Liberation Serif" : "Noto Sans CJK KR"}" font-size="${size}">${text}</text>`;
  }
  function path(d, color, stroke, opacity = 1) {
    svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round" opacity="${opacity}"/>`;
  }
  function box(x, y, size, fill, stroke, line = 3, opacity = 1) {
    svg += `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${line}"/>`;
  }
  function dense(shift) {
    // A single hidden unit has 576 fixed incoming edges. Only the pixel values move.
    // Show four entries of the row-major vector and zero-fill the uncovered columns.
    path("M508 240h66m-20 -20l20 20 -20 20", white, 5);
    for (const [n, y] of [[1, 38], [9, 174], [21, 310], [576, 446]]) {
      const tracked = n === 9 || n === 21;
      const color = tracked ? gold : "#babfc4";
      const value = (n - 1) % 24 < shift ? 0 : values[n - 1 - shift];
      const tip = n === 9 + shift;
      path(`M830 ${y}H1110L1390 240`, color, tracked ? 4 : 3);
      label(672, y+14, n+"번", 40, color);
      svg += `<circle cx="830" cy="${y}" r="42" fill="${tip ? gold : "#090b0d"}" stroke="${color}" stroke-width="4"/>`;
      label(830, y+16, value, 49, tip ? "#191506" : white, true);
      label(996, y-14, "w" + sub(n), 52, color, true);
      if (n !== 576) {
        for (const offset of [56, 68, 80])
          svg += `<circle cx="830" cy="${y + offset}" r="3" fill="${white}"/>`;
      }
    }
    svg += '<circle cx="1390" cy="240" r="69" stroke="#ffda84" stroke-width="5" fill="#231f15"/>';
  }
  path("M48 630H1552", "#333941", 2);
  for (const cnn of [false, true]) {
    const color = cnn ? mint : gold;
    const tip = (ear - 1) * cell, filter = (7 + scan) * cell;
    svg += `<g transform="translate(50 ${cnn ? 742 : 106})">`;
    label(57, -42, cnn ? "CNN" : "MLP", 56, color, true);
    label(cnn ? 870 : 786, -42, cnn ? "필터 가중치 9개" : "입력 576개", 42);
    label(1390, -42, cnn ? "출력 한 칸" : "은닉 노드 하나", 42);
    label(tip + 10, -42, ear + "번", 40);
    path(`M${tip + 10} -28V-3`, white, 3);
    svg += `<g clip-path="url(#bounds)">
      <rect width="${side}" height="${side}" fill="black"/>
      <use xlink:href="#cat" x="${cell * shift}"/>
    </g>`;
    path(grid(24, cell), "#080c10", 1.6, 0.62);
    if (shift) {
      for (let i = 1; i < 24; i++) {
        path(`M0 ${i*cell}h${shift*cell}`, "#444950", 1.3);
        if (i <= shift) path(`M${i*cell} 0v480`, "#444950", 1.3);
      }
    }
    box(0, 0, side, "none", cnn ? "#73797c" : gold, cnn ? 2 : 4);
    if (cnn) {
      svg += `<path d="M0 0h480v480H0Z M${filter} 0h60v60h-60Z" fill-rule="evenodd" fill="black" opacity=".42"/>`;
      box(filter, 0, 60, "none", mint, 5);
      box(filter + cell, 0, cell, mint, mint, 2, 0.48);
      path(`M${filter+20} 0v60M${filter+40} 0v60M${filter} 20h60M${filter} 40h60`, mint, 2);
    }
    const highlight = !cnn || matched ? color : white;
    box(tip, 0, cell, highlight, highlight, 4, 0.83);
    if (!cnn) {
      dense(shift);
    } else {
      label(555, 264, "×", 86, white, true);
      path("M1152 240h78m-22 -21l22 21 -22 21", white, 5);
      svg += '<g transform="translate(630 0)">';
      for (let i = 0; i < 9; i++) {
        const x = i%3 * 160, y = Math.floor(i/3) * 160;
        const active = i === 1 && matched;
        box(x, y, 160, active ? mint : i === 1 ? "#285a51" : "#0c211f", mint);
        label(x+80, y+103, "k" + sub(i+1), 72, active ? "#071a16" : white, true);
      }
      // Valid convolution, stride one: the top-left corner of the window indexes the output.
      svg += '</g><g transform="translate(1258 108)">';
      box(0, 0, 264, "#0c211f", mint, 2);
      path(grid(22, 12), mint, 1, 0.37);
      box((7+scan)*12, 0, 12, mint, mint, 4);
      svg += "</g>";
    }
    svg += "</g>";
  }
  return sharp(Buffer.from(svg + "</svg>"));
}

await frame(0).webp({ quality: 95 }).toFile(output + ".webp");
const video = spawn("ffmpeg", [
  "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
  "-video_size", `${width}x${height}`, "-framerate", String(fps), "-i", "pipe:0",
  "-metadata", "comment=Photo: Erik-Jan Leusink, CC0. https://commons.wikimedia.org/wiki/File:Cat_resting_on_a_couch_(Unsplash).jpg",
  "-c:v", "libx264", "-threads", "5", "-crf", "16", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", output + ".mp4",
], { stdio: ["pipe", "ignore", "inherit"] });
const exit = once(video, "close");
let last, rgb;
for (let i = 0; i < 12 * fps; i++) {
  const state = stage(i);
  if (state !== last) rgb = await frame(state).removeAlpha().raw().toBuffer();
  last = state;
  if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
