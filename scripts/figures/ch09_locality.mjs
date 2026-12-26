// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir, small } from "./ch09_cat.mjs";

const gray = await sharp(small).greyscale().raw().toBuffer();
const photo = (await sharp(cat).resize(480).jpeg({ quality: 95 }).toBuffer()).toString("base64");
const grid = (await sharp(small).resize(480, 480, { kernel: "nearest" }).png().toBuffer()).toString("base64");
const mint = "#83efda", gold = "#ffda84", white = "#f5f5f5";
const mix = (a, b, p) => a + (b - a) * p;
const subscript = n => String(n).replace(/\d/g, d => "₀₁₂₃₄₅₆₇₈₉"[d]);
const pixel = (index, y, start, color) => ({
  index, y, start, color, sub: subscript(index), value: gray[index - 1],
  col: (index - 1) % 24, row: Math.floor((index - 1) / 24),
});
const samples = [
  pixel(9, 192, 1.4, mint), pixel(10, 304, 2.1, mint),
  pixel(33, 496, 2.6, mint), pixel(576, 704, 3.45, gold),
];

function frame(t) {
  function ramp(start, duration) {
    const u = Math.min(1, Math.max(0, (t - start) / duration));
    return u * u * (3 - 2 * u);
  }
  const focus = ramp(0.45, 0.85) * (1 - ramp(13.05, 0.95));
  const top = 192 + 84 * focus;
  const travel = ramp(4.5, 1.5), numbers = ramp(6.05, 0.55);
  const nodes = ramp(6.95, 0.4), input = ramp(7.45, 0.95);
  const labels = ramp(8.4, 0.35), connect = ramp(8.75, 0.95);
  const end = 1 - ramp(13.05, 0.65);
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="864"><rect width="1600" height="864" fill="black"/>';
  function text(x, y, label, size = 46, fill = white) {
    svg += `<text x="${x}" y="${y}" font-family="Liberation Serif" font-size="${size}" fill="${fill}" text-anchor="middle">${label}</text>`;
  }
  function line(d, color = "#ccc", width = 3) {
    svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
  }
  function rect(x, y, w, h, fill, stroke = "none", width = 3) {
    svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  }
  function circle(x, y, r, fill, stroke = "none") {
    svg += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`;
  }
  function group(opacity, draw) {
    if (opacity <= 0) return;
    svg += `<g opacity="${opacity}">`;
    draw();
    svg += "</g>";
  }
  function dots(x) {
    for (const y of [124, 400, 600])
      for (const j of [-1, 0, 1]) circle(x, y + 13 * j, 3.5, white);
  }

  // Keep the photo, vector and input column aligned with ch09_input.
  text(300, 68, "Image");
  text(300, 821, "24 × 24", 42);
  svg += `<image x="60" y="${top}" width="480" height="480" xlink:href="data:image/jpeg;base64,${photo}"/>`;
  group(0.42 * focus, () => {
    svg += `<image x="60" y="${top}" width="480" height="480" xlink:href="data:image/png;base64,${grid}"/>`;
  });
  for (let i = 1; i < 24; i++)
    line(`M60 ${top + 20 * i}h480M${60 + 20 * i} ${top}v480`, "#1118", 1.5);
  rect(60, top, 480, 480, "none", "#bbb", 2);

  group(end, () => {
    // Magnify the corner of the ear. Subscripts denote positions, not brightness.
    group(ramp(1.4, 0.35), () => {
      line(`M160 164V228L220 ${top}`, "#a2abae", 2);
    });
    group(ramp(2.1, 0.35), () => {
      line(`M320 164V228L260 ${top}`, "#a2abae", 2);
    });
    for (const { col, row, color, sub, start, value } of samples) {
      group(ramp(start, 0.35), () => {
        const x = 60 + 20 * col, y = top + 20 * row;
        rect(x, y, 20, 20, color + "55", color, 4);
        if (row < 2) {
          const left = 160 + (col - 8) * 80, upper = 100 + row * 64;
          rect(left, upper, 80, 64, `rgb(${value},${value},${value})`, color);
          text(left + 40, upper + 45, "x" + sub, 44, color);
        } else {
          line(`M${x - 2} ${y + 10}h-38`, color);
          rect(x - 148, y - 19, 106, 56, "#171717", color);
          text(x - 95, y + 23, "x" + sub, 42, color);
        }
      });
    }

    group(ramp(4.15, 0.45), () => {
      text(754, 68, "Flatten");
      text(754, 821, "576 × 1", 42);
      line("M727 100h-12v658h12M781 100h12v658h-12");
      dots(754);
    });
    group(ramp(5.9, 0.35), () => line("M572 432h92m-14 -14l14 14 -14 14"));
    group(nodes, () => {
      text(1010, 68, "Input");
      dots(1010);
    });
    group(ramp(8.45, 0.35), () => {
      text(1440, 68, "Hidden");
      text(1225, 821, "FC Layer", 42);
    });

    for (const { col, row, y, color, value, sub } of samples) {
      // Copy the four cells to their positions in the flattened vector.
      group(ramp(4.45, 0.2) * (1 - numbers), () => {
        const x = mix(70 + 20 * col, 754, travel);
        const cy = mix(top + 10 + 20 * row, y, travel);
        const r = mix(10, 23, travel);
        rect(x - r, cy - r, 2 * r, 2 * r, `rgb(${value},${value},${value})`, color);
      });
      group(connect, () => {
        line(`M1010 ${y}L${mix(1010, 1440, connect)} ${mix(y, 432, connect)}`, color, 4);
      });
      group(ramp(9.35, 0.4), () => {
        const cy = mix(y, 432, 0.42);
        svg += '<g stroke="black" stroke-width="18" stroke-linejoin="round">';
        text(1190, cy + 13, "w" + sub, 45, "black");
        svg += "</g>";
        text(1190, cy + 13, "w" + sub, 45, color);
      });
      group(nodes, () => circle(1010, y, 36, "black", color));
      group(input, () => text(754, y + 15, value, 44));
      group(numbers, () => text(mix(754, 1010, input), y + 15, value, 44, color));
      group(labels, () => {
        line(`M810 ${y}h51m-12 -12l12 12 -12 12`, "#ccc", 2.5);
        text(917, y + 14, "x" + sub, 42, color);
      });
    }
    group(ramp(8.45, 0.35), () => circle(1440, 432, 36, "#171717", white));
  });
  return sharp(Buffer.from(svg + "</svg>"));
}

const file = dir + "/pixel-locality";
await frame(10).webp({ quality: 95 }).toFile(file + ".webp");
const video = spawn("ffmpeg", [
  "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
  "-video_size", "1600x864", "-framerate", "30", "-i", "pipe:0",
  "-metadata", "comment=Photo: Erik-Jan Leusink, CC0. https://commons.wikimedia.org/wiki/File:Cat_resting_on_a_couch_(Unsplash).jpg",
  "-c:v", "libx264", "-threads", "5", "-crf", "16", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", file + ".mp4",
], { stdio: ["pipe", "ignore", "inherit"] });
const exit = once(video, "close");
for (let i = 0; i < 14 * 30; i += 4) {
  const frames = await Promise.all([0, 1, 2, 3].map(offset =>
    frame((i + offset) / 30).removeAlpha().raw().toBuffer(),
  ));
  for (const rgb of frames)
    if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
