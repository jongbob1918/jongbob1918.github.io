// Run from the repository root with Node, sharp and Liberation Serif.
import sharp from "sharp";
import { cat } from "./ch09_cat.mjs";

const dir = "site/src/assets/diagrams/archive/cnn";

// One-based row-major positions in the 24 × 24 photo, not pixel intensities.
const columns = 24, ear = 9, below = ear + columns;
const photo = await sharp(cat).resize(384).png().toBuffer();
const coral = "#ff9188", blue = "#86c6ff";
function cell(index, x, y) {
  const fill = index === ear ? coral : index === below ? blue : "#23282d";
  const ink = fill === "#23282d" ? "#d0d6da" : "#101418";
  return `<rect x="${x}" y="${y}" width="48" height="48" fill="${fill}"/>
    <text x="${x + 24}" y="${y + 33}" fill="${ink}">${index}</text>`;
}
const patch = Array.from({ length: 9 }, (_, i) => {
  const row = Math.floor(i / 3), col = i % 3;
  return cell(ear - 1 + row * columns + col, 237 + 50 * col, 46 + 50 * row);
});
const strip = [ear - 1, ear, ear + 1, null, below - 1, below, below + 1].map((n, i) =>
  n === null ? '<text x="609" y="129">···</text>' : cell(n, 435 + 50 * i, 96)
);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="480" viewBox="0 0 800 240">
  <rect width="800" height="240" fill="black"/>
  <image x="24" y="24" width="192" height="192" xlink:href="data:image/png;base64,${photo.toString("base64")}"/>
  <rect x="80" y="24" width="24" height="24" stroke="white" stroke-width="1.5" fill="none"/>
  <path d="M104 24L237 46M104 48L237 194" fill="none" stroke="#c7cdd3" stroke-width="1.3"/>
  <g font-family="Liberation Serif" font-size="27" fill="white" text-anchor="middle">
    ${patch.join("")}
    <text x="609" y="51">Flatten</text>
    <path d="M393 120h34m-9-9 9 9-9 9" fill="none" stroke="#c7cdd3" stroke-width="2"/>
    ${strip.join("")}
    <path d="M509 153v19h200v-19" fill="none" stroke="#a5adb5" stroke-width="2"/>
    <text x="609" y="204">+${columns}</text>
  </g>
</svg>`;
await sharp(Buffer.from(svg)).webp({ quality: 95 }).toFile(dir + "/pixel-neighbors.webp");
