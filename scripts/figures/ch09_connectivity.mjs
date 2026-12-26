// Run with Node and sharp. Pass an optional MP4 filename to render a preview.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir } from "./ch09_cat.mjs";

const photo = (await sharp(cat).jpeg({ quality: 96 }).toBuffer()).toString("base64");
const mint = "#83efda", gold = "#ffda84";
const hidden = [176, 350, 524, 698];
const inputs = [
  { name: "A", col: 8, row: 0, y: 207, color: mint, start: 0.4 },
  { name: "B", col: 9, row: 0, y: 369, color: mint, start: 1.9 },
  { name: "C", col: 2, row: 21, y: 663, color: gold, start: 3.7 },
];

function frame(t) {
  function ramp(start, duration) {
    const x = Math.min(1, Math.max(0, (t - start) / duration));
    return x * x * (3 - 2 * x);
  }
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="864">
    <rect width="1600" height="864" fill="black"/>
    <image x="60" y="198" width="576" height="576" xlink:href="data:image/jpeg;base64,${photo}"/>`;
  function label(x, y, text, color = "white") {
    svg += `<text x="${x}" y="${y}" text-anchor="middle" font-size="48" font-family="Liberation Serif" fill="${color}">${text}</text>`;
  }
  function path(d, color, width) {
    svg += `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linejoin="round"/>`;
  }
  function node(x, y, color, fill) {
    svg += `<circle cx="${x}" cy="${y}" r="39" fill="${fill}" stroke="${color}" stroke-width="4"/>`;
  }
  label(348, 68, "Image");
  label(884, 68, "Input");
  label(1416, 68, "Hidden");
  for (let i = 1; i < 24; i++) {
    path(`M60 ${198 + 24*i}h576M${60 + 24*i} 198v576`, "#1118", 1.5);
  }
  path("M60 198h576v576H60Z", "#acb1b6", 2);
  for (const cy of [124, 517, 755]) {
    for (let i = -1; i <= 1; i++)
      svg += `<circle cx="884" cy="${cy + i*15}" r="4" fill="#b9c1c8"/>`;
  }
  for (const { y } of inputs) node(884, y, "#737c83", "#161a1d");
  for (const [index, { name, col, row, y, color, start }] of inputs.entries()) {
    const x = 60 + col * 24, top = 198 + row * 24;
    const focus = ramp(start, 0.25) * (1 - ramp(7.5, 0.5));
    const progress = ramp(start + 0.65, 0.7);
    const route = [
      `M${x+12} ${top}V148Q${x+12} 129 ${x+31} 129H703Q735 129 735 161V177Q735 ${y} 765 ${y}H823`,
      `M${x+24} ${top+12}H658Q690 ${top+12} 690 ${top+44}V${y-32}Q690 ${y} 722 ${y}H823`,
      `M${x+12} ${top+24}V772Q${x+12} 804 ${x+44} 804H658Q690 804 690 772V${y+32}Q690 ${y} 722 ${y}H823`,
    ][index];
    svg += `<g opacity="${focus}">`;
    svg += `<rect x="${x}" y="${top}" width="24" height="24" fill="${color}" fill-opacity=".6" stroke="${color}" stroke-width="5"/>`;
    svg += `<g opacity="${ramp(start + 0.2, 0.35)}">`;
    path(route, "black", 8);
    path(route + `M808 ${y-12}l15 12 -15 12`, color, 4);
    node(884, y, color, name === "C" ? "#382c14" : "#12352f");
    label(884, y + 16, name, color);
    svg += "</g>";
    for (const target of hidden) {
      path(`M923 ${y}L${923 + 493*progress} ${y + (target-y)*progress}`, color, 4);
    }
    svg += "</g>";
  }
  for (const y of hidden) node(1416, y, "#eee", "#181818");
  return sharp(Buffer.from(svg + "</svg>"));
}

await frame(6).webp({ quality: 95 }).toFile(dir + "/fc-connectivity.webp");
if (process.argv[2]) {
  const video = spawn("ffmpeg", [
    "-loglevel", "error", "-n", "-f", "rawvideo", "-pixel_format", "rgb24",
    "-video_size", "1600x864", "-framerate", "30", "-i", "pipe:0",
    "-metadata", "comment=Photo: Erik-Jan Leusink, CC0. https://commons.wikimedia.org/wiki/File:Cat_resting_on_a_couch_(Unsplash).jpg",
    "-c:v", "libx264", "-threads", "5", "-crf", "16", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", process.argv[2],
  ], { stdio: ["pipe", "ignore", "inherit"] });
  const exit = once(video, "close");
  for (let i = 0; i < 240; i++) {
    const rgb = await frame(i / 30).removeAlpha().raw().toBuffer();
    if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
  }
  video.stdin.end();
  if ((await exit)[0]) throw Error("ffmpeg failed");
}
