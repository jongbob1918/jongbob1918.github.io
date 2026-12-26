// Run from the repository root with Node, sharp and Liberation Sans.
import sharp from "sharp";
import { cat, dir, small } from "./ch09_cat.mjs";

// Use the same 576 values, in the same order, as the Flatten example.
const { data: values, info } = await sharp(small).greyscale().raw().toBuffer({ resolveWithObject: true });
const cell = 40, pad = 24, side = info.width * cell, width = side + 2 * pad;
const frames = [], delay = [];

async function addFrame(content, ms) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${width}">
    <rect width="100%" height="100%" fill="black"/>
    <g transform="translate(${pad} ${pad})" font-family="Liberation Sans" font-size="20" text-anchor="middle">
      ${content}
    </g>
  </svg>`;
  frames.push(await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer());
  delay.push(ms);
}

async function photo(image, ms) {
  await addFrame(`<image width="${side}" height="${side}" xlink:href="data:image/png;base64,${image.toString("base64")}"/>`, ms);
}

await photo(cat, 1200);
for (const size of [192, 96, 48]) {
  const gray = await sharp(cat).greyscale().resize(size, size).png().toBuffer();
  await photo(await sharp(gray).resize(side, side, { kernel: "nearest" }).png().toBuffer(), 160);
}

async function matrix(ink, background, ms) {
  let svg = "";
  for (const [i, value] of values.entries()) {
    const x = (i % info.width) * cell, y = Math.floor(i / info.width) * cell;
    const tone = Math.round(value * background);
    svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="rgb(${tone},${tone},${tone})"/>`;
    svg += `<text x="${x + cell / 2}" y="${y + cell / 2 + 7}" fill="${tone > 117 ? "black" : "white"}" opacity="${ink}">${value}</text>`;
  }
  svg += `<path d="M8 0H-8V${side}H8 M${side - 8} 0h16v${side}h-16" fill="none" stroke="#ffda84" stroke-width="4" opacity="${1 - background}"/>`;
  await addFrame(svg, ms);
}

await matrix(0, 1, 1000);
for (let i = 1; i <= 6; i++) await matrix(i / 6, 1, i === 6 ? 1900 : 90);
for (let i = 1; i <= 6; i++) await matrix(1, 1 - i / 6, i === 6 ? 2400 : 90);

await sharp(Buffer.concat(frames), {
  raw: { width, height: width * frames.length, pageHeight: width, channels: 3 },
}).gif({ loop: 0, delay, dither: 0, effort: 7 }).toFile(dir + "/pixel-values.gif");
