// Run from the repository root with Node, sharp and Liberation Sans.
import sharp from "sharp";
import { cat, dir, small } from "./ch09_cat.mjs";

// Use the same 576 values, in the same order, as the Flatten example.
const { data: values, info } = await sharp(small).greyscale().raw().toBuffer({ resolveWithObject: true });
// Render at twice the 800 × 432 display size used by the other CNN figures.
const width = 1600, height = 864, cell = 34, side = info.width * cell;
const frames = [], delay = [];

async function addFrame(content, ms, span = side) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="black"/>
    <g transform="translate(${(width - span) / 2} ${(height - side) / 2})" font-family="Liberation Sans" text-anchor="middle">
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
  // Leave the photo square. Spread the columns as the pixel backgrounds fade.
  const gap = Math.round(22 * (1 - background));
  const pitch = cell + gap, span = info.width * pitch;
  const font = Math.round(18 + gap * 0.45);
  let svg = "";
  for (const [i, value] of values.entries()) {
    const x = (i % info.width) * pitch, y = Math.floor(i / info.width) * cell;
    const tone = Math.round(value * background);
    svg += `<rect x="${x + gap / 2}" y="${y}" width="${cell}" height="${cell}" fill="rgb(${tone},${tone},${tone})"/>`;
    svg += `<text font-size="${font}" x="${x + pitch / 2}" y="${y + cell / 2 + font * 0.35}" fill="${tone > 117 ? "black" : "white"}" opacity="${ink}">${value}</text>`;
  }
  svg += `<path d="M8 0H-8V${side}H8 M${span - 8} 0h16v${side}h-16" fill="none" stroke="#ffda84" stroke-width="4" opacity="${1 - background}"/>`;
  await addFrame(svg, ms, span);
}

await matrix(0, 1, 1000);
for (let i = 1; i <= 6; i++) await matrix(i / 6, 1, i === 6 ? 1900 : 90);
for (let i = 1; i <= 6; i++) await matrix(1, 1 - i / 6, i === 6 ? 2400 : 90);

await sharp(Buffer.concat(frames), {
  raw: { width, height: height * frames.length, pageHeight: height, channels: 3 },
}).gif({ loop: 0, delay, dither: 0, effort: 7 }).toFile(dir + "/pixel-values.gif");
