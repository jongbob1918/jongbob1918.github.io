// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir } from "./ch09_cat.mjs";

const fps = 30, duration = 8;
const cells = 24, pitch = 27, side = cells * pitch;
const top = (864 - side) / 2;
const mint = "#83efda";
const photo = (await sharp(cat).resize(side).jpeg({ quality: 96 }).toBuffer()).toString("base64");

function frame(t) {
  function ramp(start, length) {
    const u = Math.min(1, Math.max(0, (t - start) / length));
    return u * u * (3 - 2 * u);
  }
  // Slide over the ear one pixel at a time. The FC input stays fixed.
  const step = [1.7, 2.8, 3.9, 5, 6.1].reduce((s, start) => s + ramp(start, 0.28), 0);
  const reveal = ramp(0.35, 0.45) * (1 - ramp(duration - 0.5, 0.5));
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="864">
    <rect width="1600" height="864" fill="black"/>
    <defs><image id="cat" width="${side}" height="${side}" xlink:href="data:image/jpeg;base64,${photo}"/></defs>
    <path d="M800 50V814" stroke="#303537" stroke-width="2"/>`;
  function label(x, y, text, size, fill = "#f5f5f5") {
    svg += `<text x="${x}" y="${y}" font-family="Liberation Serif" font-size="${size}" fill="${fill}" text-anchor="middle">${text}</text>`;
  }
  function rect(x, y, size, fill, stroke, width = 3) {
    svg += `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  }
  function grid(x, count, stroke, width) {
    let lines = "";
    for (let i = 1; i < count; i++) {
      lines += `M${x + i * pitch} ${top}v${count * pitch}M${x} ${top + i * pitch}h${count * pitch}`;
    }
    svg += `<path d="${lines}" stroke="${stroke}" stroke-width="${width}"/>`;
  }
  function panel(center, local) {
    const x = center - side / 2;
    const start = local ? x + (7 + step) * pitch : x;
    const count = local ? 3 : cells;
    const size = count * pitch;
    label(center, 73, local ? "CNN" : "FC Layer", 56);
    svg += `<use xlink:href="#cat" x="${x}" y="${top}"/>`;
    grid(x, cells, "#0008", 1.5);
    rect(x, top, side, "none", "#9ca3a5", 2);

    // Show connected pixels, independently of the numerical values of the weights.
    svg += `<g opacity="${reveal}">`;
    if (local) {
      svg += `<path d="M${x} ${top}h${side}v${side}h-${side}Z M${start} ${top}h${size}v${size}h-${size}Z" fill-rule="evenodd" fill="#000" opacity="0.48"/>`;
    }
    rect(start, top, size, "#83efda29", mint, 6);
    grid(start, count, local ? mint : "#83efda66", local ? 3 : 1.6);
    label(center, 827, `${count} × ${count} pixels`, 48, mint);
    svg += "</g>";
  }
  panel(400, false);
  panel(1200, true);
  return sharp(Buffer.from(svg + "</svg>"));
}

const file = dir + "/pixel-locality";
await frame(2.2).webp({ quality: 95 }).toFile(file + ".webp");
const video = spawn("ffmpeg", [
  "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
  "-video_size", "1600x864", "-framerate", String(fps), "-i", "pipe:0",
  "-metadata", "comment=Photo: Erik-Jan Leusink, CC0. https://commons.wikimedia.org/wiki/File:Cat_resting_on_a_couch_(Unsplash).jpg",
  "-c:v", "libx264", "-threads", "5", "-crf", "16", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", file + ".mp4",
], { stdio: ["pipe", "ignore", "inherit"] });
const exit = once(video, "close");
for (let i = 0; i < duration * fps; i += 4) {
  const frames = await Promise.all([0, 1, 2, 3].map(offset =>
    frame((i + offset) / fps).removeAlpha().raw().toBuffer(),
  ));
  for (const rgb of frames)
    if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
