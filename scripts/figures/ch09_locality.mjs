// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat } from "./ch09_cat.mjs";

const dir = "site/src/assets/diagrams/archive/cnn";

const fps = 30, duration = 8;
const cells = 24, pitch = 22, side = cells * pitch;
const top = 248, outputY = 150, spacing = 88;
const mint = "#83efda";
const photo = (await sharp(cat).resize(side).jpeg({ quality: 96 }).toBuffer()).toString("base64");

function frame(t) {
  function ramp(start, length) {
    const u = Math.min(1, Math.max(0, (t - start) / length));
    return u * u * (3 - 2 * u);
  }
  // Show five adjacent outputs in the first row of a valid, stride-one convolution.
  // Both selections advance together. Only the convolution's input window moves.
  const step = [2.25, 3.5, 4.75, 6].reduce((s, start) => s + ramp(start, 0.25), 0);
  const fade = 1 - ramp(duration - 0.5, 0.5);
  const selected = ramp(0.4, 0.27) * fade;
  const reveal = ramp(0.64, 0.45) * fade;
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
    const node = center + spacing * (step - 2);
    const start = local ? x + (7 + step) * pitch : x;
    const count = local ? 3 : cells;
    const size = count * pitch;
    label(center, 64, local ? "Convolutional Layer" : "FC Layer", 50);
    svg += `<use xlink:href="#cat" x="${x}" y="${top}"/>`;
    grid(x, cells, "#0008", 1.5);
    rect(x, top, side, "none", "#9ca3a5", 2);

    // Show connected pixels, independently of the numerical values of the weights.
    svg += `<g opacity="${reveal}">`;
    if (local) {
      svg += `<path d="M${x} ${top}h${side}v${side}h-${side}Z M${start} ${top}h${size}v${size}h-${size}Z" fill-rule="evenodd" fill="#000" opacity="0.55"/>`;
    }
    svg += `<path d="M${start} ${top} L${node} ${outputY + 30} L${start + size} ${top}" fill="${mint}" fill-opacity=".13" stroke="${mint}" stroke-width="3"/>`;
    rect(start, top, size, "#83efda29", mint, 6);
    grid(start, count, local ? mint : "#83efda66", local ? 3 : 1.6);
    label(center, 836, `${count} × ${count} pixels`, 44, mint);
    svg += "</g>";

    function output(cx, active) {
      const fill = active ? mint : "#14191b", stroke = active ? mint : "#adb3b6";
      if (local) rect(cx - 30, outputY - 30, 60, fill, stroke);
      else svg += `<circle cx="${cx}" cy="${outputY}" r="30" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`;
    }
    for (let i = -2; i <= 2; i++) {
      const cx = center + spacing * i;
      output(cx, false);
      const intensity = Math.max(0, 1 - Math.abs(step - (i + 2)));
      svg += `<g opacity="${selected * intensity}">`;
      output(cx, true);
      svg += "</g>";
    }
    if (local) {
      for (const sign of [-1, 1])
        for (let i = -1; i <= 1; i++)
          svg += `<circle cx="${center + sign * 250 + i * 14}" cy="${outputY}" r="4" fill="#adb3b6"/>`;
    }
  }
  panel(400, false);
  panel(1200, true);
  return sharp(Buffer.from(svg + "</svg>"));
}

const file = dir + "/pixel-locality";
await frame(2.9).webp({ quality: 95 }).toFile(file + ".webp");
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
