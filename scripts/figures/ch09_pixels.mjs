// Run from the repository root with Node, sharp and Liberation Sans Narrow.
import sharp from "sharp";
import { cat, dir, small } from "./ch09_cat.mjs";

// Use the same 576 values, in the same order, as the Flatten example.
const { data: values, info } = await sharp(small).greyscale().raw().toBuffer({ resolveWithObject: true });
// Render at twice the 800 × 432 display size used by the other CNN figures.
const width = 1600, height = 864, cell = 34, side = info.width * cell;
const frames = [], delay = [];

async function addFrame(content, ms) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="white"/>
    <g transform="translate(${(width - side) / 2} ${(height - side) / 2})" font-family="Liberation Sans Narrow" font-size="22" text-anchor="middle">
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

// Crossfade in place. Every number stays centered on its original pixel.
let grid = "", numbers = "";
for (const [i, value] of values.entries()) {
  const x = (i % info.width) * cell, y = Math.floor(i / info.width) * cell;
  grid += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="rgb(${value},${value},${value})"/>`;
  numbers += `<text x="${x + cell / 2}" y="${y + cell / 2 + 8}">${value}</text>`;
}
numbers += `<path d="M8 0H-8V${side}H8 M${side - 8} 0h16v${side}h-16" fill="none" stroke="black" stroke-width="3"/>`;

await addFrame(grid, 1300);
for (let i = 1; i <= 10; i++) {
  const t = i / 10;
  await addFrame(`<g opacity="${1 - t}">${grid}</g><g fill="black" opacity="${t}">${numbers}</g>`, i === 10 ? 3000 : 100);
}

await sharp(Buffer.concat(frames), {
  raw: { width, height: height * frames.length, pageHeight: height, channels: 3 },
}).gif({ loop: 0, delay, dither: 0, effort: 7 }).toFile(dir + "/pixel-values.gif");
