// Run from the repository root with Node, sharp, ffmpeg and Liberation Serif.
import sharp from "sharp";
import { dir, cat, small } from "./ch09_cat.mjs";

const hidden = 1000;
const format = (n) => n.toLocaleString("en-US");
const images = [];
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="920">
  <rect width="100%" height="100%" fill="black"/>
  <g font-family="Liberation Serif" text-anchor="middle">`;
function label(x, y, value, size = 50, color = "#f5f5f5") {
  svg += `<text x="${x}" y="${y}" font-size="${size}" fill="${color}">${value}</text>`;
}
label(224, 66, "Image", 46);
label(600, 66, "Inputs", 46);
label(960, 66, "Hidden nodes", 46);
label(1344, 66, "Weights", 46);

async function row(top, source, side, channels) {
  const input = await sharp(source)
    .resize(side, side)
    .png()
    .toBuffer();
  const thumb = await sharp(input)
    .resize(288, 288, { kernel: "nearest" })
    .png()
    .toBuffer();
  images.push({ input: thumb, top, left: 80 });
  svg += `<rect x="79" y="${top - 1}" width="290" height="290" fill="none" stroke="#92979b" stroke-width="2"/>`;
  label(224, top + 342, [side, side, channels].join(" × "), 44);
  const inputs = side * side * channels;
  const y = top + 164;
  label(600, y, format(inputs), 60);
  label(780, y, "×", 56);
  label(960, y, format(hidden), 60);
  label(1120, y, "=", 56);
  label(1344, y, format(inputs * hidden), 60, "#83efda");
}
await row(108, small, 24, 1);
await row(534, cat, 256, 3);
svg += '</g></svg>';
await sharp(Buffer.from(svg))
  .composite(images)
  .webp({ quality: 95 })
  .toFile(dir + "/fc-weights.webp");
