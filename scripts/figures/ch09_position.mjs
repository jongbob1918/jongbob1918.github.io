// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
import sharp from "sharp";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
const dir = "site/public/images/notes/cnn";
const photo = execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-i",
  dir + "/mlp-input.mp4",
  "-vf",
  "crop=480:480:60:192",
  "-frames:v",
  "1",
  "-f",
  "image2pipe",
  "-vcodec",
  "png",
  "-",
]);
const cat = await sharp(photo)
  .extract({ left: 1, top: 1, width: 478, height: 478 })
  .resize(576, 576)
  .png()
  .toBuffer();
const small = await sharp(cat).greyscale().resize(24, 24).png().toBuffer();
const pixels = await sharp(small)
  .resize(576, 576, { kernel: "nearest" })
  .png()
  .toBuffer();
const mint = "#83efda",
  white = "#f5f5f5",
  gray = "#92979b";
function ease(x) {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
}
function frame(t, poster = false) {
  const ramp = (start, duration) => ease((t - start) / duration);
  const right =
    ramp(4, 0.7) - ramp(9, 0.42) + ramp(10.35, 0.42) - ramp(11.55, 0.45);
  const down =
    ramp(5.35, 0.7) - ramp(9, 0.42) + ramp(10.35, 0.42) - ramp(11.55, 0.45);
  const before = poster
    ? 1
    : ramp(1, 0.45) - ramp(3.95, 0.36) + ramp(9.06, 0.36) - ramp(10.35, 0.36);
  const after = poster
    ? 1
    : ramp(5.88, 0.42) - ramp(9, 0.36) + ramp(10.42, 0.36) - ramp(11.55, 0.45);
  const grid = poster ? 1 : ramp(0.3, 0.8) - ramp(11.55, 0.45);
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
  s += '<g clip-path="url(#photo)">';
  for (const [im, opacity] of [
    [cat, 1],
    [pixels, poster ? 0.45 : grid * 0.88],
  ]) {
    s +=
      '<image x="' +
      (64 + 24 * right) +
      '" y="' +
      (176 + 24 * down) +
      '" width="576" height="576" opacity="' +
      opacity +
      '" xlink:href="data:image/png;base64,' +
      im.toString("base64") +
      '"/>';
  }
  for (let i = 1; i < 24; i++)
    path(
      "M64 " + (176 + i * 24) + "h576M" + (64 + i * 24) + " 176v576",
      "#111",
      1.4,
      0.65 * grid,
    );
  s += "</g>";
  path("M64 176h576v576H64Z", gray, 2);
  const x = 268 + 24 * right,
    y = 188 + 24 * down;
  function cell(cx, cy, opacity) {
    s +=
      '<rect x="' +
      (cx - 12) +
      '" y="' +
      (cy - 12) +
      '" width="24" height="24" fill="#83efda" fill-opacity=".28" stroke="' +
      mint +
      '" stroke-width="4" opacity="' +
      opacity +
      '"/>';
  }
  cell(268, 188, (poster ? 0.85 : 0.36) * right * grid);
  cell(x, y, grid);
  if (poster) {
    text(213, 144, "9", 40, mint);
    path("M226 135L268 171", mint, 2);
    text(366, 144, "34", 40, mint);
    path("M341 137L295 196", mint, 2);
  } else {
    text(x, 146, right < 0.5 ? "9" : down < 0.5 ? "10" : "34", 42, mint, grid);
  }
  text(352, 814, "24 × 24", 40, white, 1 - grid);
  const calc = poster
    ? "9 + 1 + 24 = 34"
    : right < 0.5
      ? "9"
      : down < 0.5
        ? "9 + 1 = 10"
        : "9 + 1 + 24 = 34";
  text(352, 814, calc, 43, white, grid);
  for (const y0 of [148, 302, 548, 702])
    path("M968 " + y0 + "L1440 425", "#505456", 2.5);
  for (const [y0, label] of [
    [148, "x₁"],
    [702, "x₅₇₆"],
  ]) {
    circle(968, y0, 25, "black", white);
    text(873, y0 + 12, label, 40, white);
  }
  for (const y0 of [225, 425, 625])
    for (let j = -1; j <= 1; j++) circle(968, y0 + j * 14, 2.3, white, white);
  for (const [cy, py, px, op, start, num] of [
    [302, 188, 268, before, 1.45, "₉"],
    [548, 212, 292, after, 6.25, "₃₄"],
  ]) {
    const progress = poster || t >= 9 ? 1 : ramp(start, 0.92);
    const weight = poster || t >= 9 ? 1 : ramp(start + 0.92, 0.7);
    const route =
      "M" +
      (px + 16) +
      " " +
      py +
      "H668Q700 " +
      py +
      " 700 " +
      (py + 32) +
      "V" +
      (cy - 32) +
      "Q700 " +
      cy +
      " 732 " +
      cy +
      "H928";
    const line =
      cy === 302
        ? route
        : "M308 212H642Q670 212 670 240V520Q670 548 698 548H928";
    const reveal = (p) => 'stroke-dasharray="' + p * 1300 + ' 1600"';
    path(line, "black", 7, op, reveal(progress * (cy === 302 ? 0.575 : 0.73)));
    path(line, mint, 3, op, reveal(progress * (cy === 302 ? 0.575 : 0.73)));
    path(
      "M913 " + (cy - 11) + "l15 11 -15 11",
      mint,
      3,
      op * ease((progress - 0.8) / 0.2),
    );
    path("M968 " + cy + "L1440 425", mint, 4, op, reveal(weight * 0.38));
    circle(968, cy, 26, "black", gray);
    circle(968, cy, 26, "#163a34", mint, op * progress);
    text(862, cy - 19, "x" + num, 43, gray);
    text(862, cy - 19, "x" + num, 43, mint, op * progress);
    const ty = cy === 302 ? 331 : 530;
    text(1204, ty, "w" + num, 46, gray);
    text(1204, ty, "w" + num, 46, mint, op * weight);
  }
  circle(1440, 425, 43, "black", white);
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
for (let i = 0; i < 360; i++) {
  const rgb = await frame(i / 30)
    .removeAlpha()
    .raw()
    .toBuffer();
  if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
