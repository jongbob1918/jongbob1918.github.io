// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir, pixels, small } from "./ch09_cat.mjs";

const output = dir + "/pixel-values";
const photo = cat.toString("base64");
const gray = pixels.toString("base64");
const values = await sharp(small).greyscale().raw().toBuffer();
const gold = "#ffda84";
const cell = 24, side = 24 * cell;
const col = 17, row = 12, count = 4;
const mix = (a, b, p) => a + (b - a) * p;

function frame(t) {
  const ramp = (start, duration) => {
    const p = Math.max(0, Math.min(1, (t - start) / duration));
    return p * p * (3 - 2 * p);
  };
  const reset = ramp(9.6, 0.85);
  const grayscale = ramp(0.7, 0.85) * (1 - reset);
  const left = mix(512, 104, ramp(1.35, 0.9) * (1 - reset));
  const top = 166;
  const select = ramp(2.2, 0.35) * (1 - ramp(9.2, 0.4));
  const zoom = ramp(2.7, 0.95);
  const x = left + col * cell, y = top + row * cell;
  const bx = mix(x, 920, zoom), by = mix(y, top, zoom);
  const step = mix(cell, side / count, zoom);
  const size = count * step;
  const matrix = ramp(6.85, 0.65);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="864">
    <rect width="100%" height="100%" fill="black"/>`;
  function label(cx, baseline, value, font, color, opacity = 1) {
    svg += `<text x="${cx}" y="${baseline}" font-family="Liberation Serif" font-size="${font}" text-anchor="middle" fill="${color}" opacity="${opacity}">${value}</text>`;
  }
  function path(d, stroke, width, opacity) {
    svg += `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="none" opacity="${opacity}"/>`;
  }
  function outline(x, y, width, stroke, line, opacity) {
    path(`M${x} ${y}h${width}v${width}h-${width}Z`, stroke, line, opacity);
  }
  function picture(data, opacity) {
    if (opacity) svg += `<image x="${left}" y="${top}" width="${side}" height="${side}" opacity="${opacity}" xlink:href="data:image/png;base64,${data}"/>`;
  }

  picture(photo, grayscale < 1 ? 1 : 0);
  picture(gray, grayscale);
  outline(left, top, side, "#bbbbbb", 2, 1);
  label(left + side / 2, 108, "RGB", 52, "white", Math.max(0, 1 - 2 * grayscale));
  label(left + side / 2, 108, "24 × 24", 52, "white", Math.max(0, 2 * grayscale - 1));

  if (select) {
    svg += `<g opacity="${select}">`;
    outline(x, y, cell * count, gold, 6, 1);
    path(`M${x + cell * count} ${y}L${bx} ${by}M${x + cell * count} ${y + cell * count}L${bx} ${by + size}`, gold, 3, zoom * 0.8);
    label(bx + size / 2, 108, "4 × 4", 52, gold, zoom);

    // Keep every number at the center of the pixel it replaces.
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        const v = values[(row + r) * 24 + col + c];
        const px = bx + c * step, py = by + r * step;
        const show = ramp(4 + 0.22 * r + 0.07 * c, 0.35);
        svg += `<rect x="${px}" y="${py}" width="${step}" height="${step}" fill="rgb(${v},${v},${v})" opacity="${1 - matrix}"/>`;
        if (show) {
          const darkInk = v * (1 - matrix) > 117;
          label(px + step / 2, py + step / 2 + 21, v, 62, darkInk ? "black" : "white", show);
        }
      }
    }
    for (let i = 1; i < count; i++) {
      path(`M${bx + i * step} ${by}v${size}M${bx} ${by + i * step}h${size}`, "#eee", 2, 0.45 * zoom * (1 - matrix));
    }
    outline(bx, by, size, gold, 5, 1 - matrix);
    path(`M${bx + 26} ${by}h-26v${size}h26M${bx + size - 26} ${by}h26v${size}h-26`, gold, 6, matrix);
    svg += "</g>";
  }
  return sharp(Buffer.from(svg + "</svg>"));
}

await frame(5.4).webp({ lossless: true }).toFile(output + ".webp");
const fps = 30;
const video = spawn("ffmpeg", [
  "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
  "-video_size", "1600x864", "-framerate", String(fps), "-i", "pipe:0",
  "-c:v", "libx264", "-threads", "4", "-crf", "16", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", output + ".mp4",
], { stdio: ["pipe", "ignore", "inherit"] });
const exit = once(video, "close");
for (let i = 0; i < 10.5 * fps; i++) {
  const rgb = await frame(i / fps).removeAlpha().raw().toBuffer();
  if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
