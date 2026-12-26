// Run from the repo root with Node, sharp, ffmpeg and Liberation Serif.
import sharp from "sharp";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cat, small, dir } from "./ch09_cat.mjs";
const tones = await sharp(small).greyscale().raw().toBuffer();
const values = [...tones.slice(0, 4), ...tones.slice(-4)];
const accent = "#ffda84";
const photo = (await sharp(cat).jpeg({ quality: 95 }).toBuffer()).toString(
  "base64",
);
const scales = [132, 213, 293, 375, 488, 569, 650, 731];
const hidden = [216, 324, 432, 540, 648];
const outputs = [351, 513];
const mix = (a, b, p) => a + (b - a) * p;
function frame(t) {
  const ramp = (start, duration) => {
    const v = Math.min(1, Math.max(0, (t - start) / duration));
    return v * v * (3 - 2 * v);
  };
  const gray = ramp(0.55, 0.8),
    space = ramp(1.65, 0.85);
  const unroll = ramp(2.55, 2.4),
    zoom = ramp(4.55, 1.55);
  const omit = ramp(5.15, 1.65),
    turn = ramp(7.3, 1.35);
  const show = ramp(8.65, 0.55),
    numbers = ramp(9.35, 0.6),
    nodes = ramp(10.45, 0.45),
    input = ramp(11.05, 1.1),
    labels = ramp(12.15, 0.35);
  const end = ramp(16.4, 0.4);
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="864"><rect width="1600" height="864" fill="black"/>';
  function group(op, transform = "") {
    svg += '<g opacity="' + op + '" transform="' + transform + '">';
  }
  function close() {
    svg += "</g>";
  }
  function text(x, y, value, size = 46, color = "#f5f5f5") {
    svg +=
      '<text font-family="Liberation Serif" text-anchor="middle" x="' +
      x +
      '" y="' +
      y +
      '" font-size="' +
      size +
      '" fill="' +
      color +
      '">' +
      value +
      "</text>";
  }
  function path(d, color = "#ddd", width = 3) {
    svg +=
      '<path d="' +
      d +
      '" stroke="' +
      color +
      '" stroke-width="' +
      width +
      '" fill="none"/>';
  }
  function circle(x, y, r, fill = "#171717", stroke = "#eee", width = 3) {
    svg +=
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
      '" stroke-width="' +
      width +
      '"/>';
  }
  function square(x, y, side, v) {
    const b = Math.round(36 + v * 0.86);
    svg +=
      '<rect x="' +
      (x - side / 2) +
      '" y="' +
      (y - side / 2) +
      '" width="' +
      side +
      '" height="' +
      side +
      '" fill="rgb(' +
      [b, b, b] +
      ')"/>';
  }
  function picture(cx, side, op) {
    if (op <= 0) return;
    group(op);
    svg +=
      '<image x="' +
      (cx - side / 2) +
      '" y="' +
      (432 - side / 2) +
      '" width="' +
      side +
      '" height="' +
      side +
      '" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="data:image/jpeg;base64,' +
      photo +
      '"/>';
    close();
  }
  group(1 - end);
  group(1 - ramp(1.6, 0.35));
  text(800, 68, "Image");
  close();
  group(ramp(2, 0.4) * (1 - ramp(9.2, 0.3)));
  text(800 - 46 * turn, 68, "Flatten");
  close();
  group(ramp(9.5, 0.45));
  text(754, 68, "Pixel values");
  close();
  group(1 - ramp(7.3, 0.55));
  text(800, 821, "24 × 24 = 576", 42);
  close();
  group(ramp(8, 0.55));
  text(754, 821, "576 × 1", 42);
  close();
  picture(800, 576, 1 - gray);
  // Keep every row intact. Swing the row origins onto a common baseline,
  // then bring the two ends into view as the middle is abbreviated.
  const angle = (unroll * Math.PI) / 2;
  const pitch = mix(24, 13, zoom);
  const dx = Math.sin(angle) * (24 + 0.8) * pitch;
  const dy = (24 + 4 * space) * (1 - ramp(4.08, 0.87));
  group(
    gray,
    "translate(" + (800 - 46 * turn) + " 432) rotate(" + turn * 90 + ")",
  );
  group(1 - numbers);
  for (let row = 0; row < 24; row++) {
    const left = (row - 11.5) * dx,
      y = (row - 11.5) * dy;
    if (!omit && Math.abs(left) > 820 + 12 * pitch) continue;
    for (let col = 0; col < 24; col++) {
      const k = 24 * row + col,
        x = left + (col - 11.5) * pitch;
      if (k < 4 || k >= 572) {
        const j = k < 4 ? k : k - 568;
        const side = j < 4 ? -1 : 1;
        const origin = side * (860 + (j < 4 ? 3 - j : j - 4) * pitch);
        square(
          omit ? mix(origin, scales[j] - 432, omit) : x,
          y,
          mix(pitch * 0.93, 40, omit),
          tones[k],
        );
      } else if (omit < 1) {
        const shrink = 1 - 0.55 * omit;
        const xx = x * shrink;
        const boundary = mix(850, 56, omit);
        if (Math.abs(xx) > boundary) continue;
        const taper =
          Math.min(1, (boundary - Math.abs(xx)) / 72) *
          Math.min(1, (1 - omit) * 6);
        square(xx, y, pitch * 0.93 * shrink * taper, tones[k]);
      }
    }
  }
  close();
  if (omit > 0.9)
    for (let j = -1; j <= 1; j++)
      circle(j * 15, 0, 4 * (omit - 0.9) * 10, "white", "none", 0);
  group(ramp(6.68, 0.35));
  path("M-331 -27v-12h662v12M-331 27v12h662v-12");
  close();
  close();
  picture(300, 480, show);
  group(show);
  text(300, 68, "Image");
  text(300, 821, "24 × 24", 42);
  for (let i = 1; i < 24; i++)
    path(
      "M60 " + (192 + 20 * i) + "h480M" + (60 + 20 * i) + " 192v480",
      "#1118",
      1.5,
    );
  path("M60 192h480v480H60Z", "#bbb", 2);
  group(numbers);
  path("M60 192h80v20H60ZM460 652h80v20h-80Z", accent, 3);
  close();
  path("M572 432h92m-14 -14l14 14 -14 14");
  close();
  group(nodes);
  text(1010, 68, "Input");
  close();
  function layer(x, rows, X, next, p, title) {
    group(p);
    text(X, 68, title);
    for (const a of rows)
      for (const b of next)
        path(
          "M" + x + " " + a + "L" + mix(x, X, p) + " " + mix(a, b, p),
          "#555",
          2.5,
        );
    close();
  }
  const hp = ramp(12.65, 0.85),
    op = ramp(13.5, 0.8);
  layer(1010, scales, 1254, hidden, hp, "Hidden");
  layer(1254, hidden, 1484, outputs, op, "Output");
  group(hp);
  for (const y of hidden) circle(1254, y, 26);
  close();
  group(op);
  for (const y of outputs) circle(1484, y, 27);
  close();
  group(nodes);
  for (const y of scales) circle(1010, y, 32, "black");
  for (let i = -1; i <= 1; i++)
    circle(1010, 432 + i * 15, 4, "white", "none", 0);
  close();
  // Replace the squares in place, then send all eight values together.
  group(numbers);
  for (const [i, y] of scales.entries()) {
    group(input);
    text(754, y + 13, values[i], 40);
    close();
    text(mix(754, 1010, input), y + 13, values[i], 40, accent);
  }
  close();
  group(labels);
  for (const y of scales)
    path("M813 " + y + "h60m-12 -12l12 12 -12 12", "#ccc", 2.5);
  for (const [y, n] of [
    [144, "₁"],
    [225, "₂"],
    [743, "₅₇₆"],
  ])
    text(920, y, "x" + n, 40);
  close();
  close();
  const restart = ramp(16.8, 0.4);
  picture(800, 576, restart);
  group(restart);
  text(800, 68, "Image");
  text(800, 821, "24 × 24 = 576", 42);
  close();
  return sharp(Buffer.from(svg + "</svg>"));
}
await frame(15)
  .webp({ quality: 95 })
  .toFile(dir + "/mlp-input.webp");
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
    dir + "/mlp-input.mp4",
  ],
  { stdio: ["pipe", "ignore", "inherit"] },
);
const exit = once(video, "close");
for (let i = 0; i < 516; i += 4) {
  const frames = await Promise.all(
    [0, 1, 2, 3].map((offset) =>
      frame((i + offset) / 30)
        .removeAlpha()
        .raw()
        .toBuffer(),
    ),
  );
  for (const rgb of frames) {
    if (!video.stdin.write(rgb)) await once(video.stdin, "drain");
  }
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
