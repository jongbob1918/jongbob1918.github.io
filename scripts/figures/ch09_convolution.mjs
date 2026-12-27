// From the repository root: node scripts/figures/ch09_convolution.mjs
// Requires sharp, ffmpeg, Noto Sans CJK KR and Liberation Serif.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir } from "./ch09_cat.mjs";

const cells = (n, fn) => Array.from({length: n*n}, (_, i) => fn(Math.floor(i/n), i%n, i));
const input = [
  1, 2, 3, 0, 1,
  0, 1, 1, 1, 2,
  1, 2, 2, 1, 3,
  2, 0, 1, 3, 1,
  3, 1, 0, 2, 2,
];
const horizontal = cells(3, (_, c) => [-1, 0, 1][c]);
const vertical = cells(3, r => [-1, 0, 1][r]);
const sum = numbers => numbers.reduce((a,b) => a+b, 0);
function convolve(kernel) {
  return cells(3, (row, col) => {
    const patch = cells(3, (r,c) => input[(row+r)*5 + col+c]);
    const products = patch.map((v,i) => v*kernel[i]);
    const sums = [0, 3, 6].map(i => sum(products.slice(i, i+3)));
    return {row, col, patch, sums, result: sum(sums)};
  });
}
const map = convolve(horizontal);
const gold = "#ffda84", mint = "#83efda", white = "#f6f6f6", dim = "#9ba5ad";
const number = n => String(n).replaceAll("-", "−");
const paren = n => n < 0 ? "(" + number(n) + ")" : String(n);
const start = h => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="${h}" viewBox="0 0 1600 ${h}"><rect width="100%" height="100%" fill="black"/>`;
const text = (x,y,str,size,color=white,math=false) =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="middle" font-family="${math ? 'Liberation Serif' : 'Noto Sans CJK KR'}">${str}</text>`;
const box = (x,y,w,h,fill,stroke="none",line=2) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${line}"/>`;
const arrow = (x,y) => `<path d="M${x} ${y}h80m-20 -20l20 20 -20 20" stroke="${white}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;

function matrix(x,y,n,size,values,style) {
  return cells(n, (r,c,i) => {
    const [bg,fg,stroke] = style(r,c,i);
    const value = values[i];
    const left = x+c*size, top = y+r*size;
    return box(left,top,size,size,bg,stroke) + (value == null ? "" :
      text(left+size/2,top+size*0.65,number(value),Math.min(size*0.48, 58),fg,true));
  }).join("");
}

// The same three regions stay in place as the input, weights and output are explained.
function frame(index, row = null, poster = false) {
  const {patch, sums, result, col, row: top} = map[index];
  let s = start(960);
  s += text(310,83,"입력  5 × 5",46);
  s += text(840,83,"필터  3 × 3",46,gold);
  s += text(1360,83,"특징 맵  3 × 3",46,mint);
  s += matrix(50,130,5,104,input,(r,c) => {
    const inWindow = r >= top && r < top+3 && c >= col && c < col+3;
    if (!inWindow) return ["#101419",dim,"#394048"];
    return row === r-top ? [gold,"#161200","#6d5733"] : ["#302818",white,"#917649"];
  });
  s += box(50+104*col,130+104*top,312,312,"none",gold,7);
  s += matrix(660,210,3,120,horizontal,r => row === r ?
    [gold,"#161200","#6d5733"] : ["#221e14",gold,"#b99b60"]);
  s += arrow(1060,390);
  const outputs = map.map((item,i) => poster || i<index || (i===index && row===null) ? item.result : null);
  s += matrix(1162,192,3,132,outputs,(_,__,i) => {
    if (i===index && row===null) return [mint,"#07251f","#37776b"];
    return ["#0a1918",mint,"#376961"];
  });
  if (row !== null)
    s += box(1162+132*col,192+132*top,132,132,"none",mint,6);
  if (row !== null) {
    const [a,b,c] = patch.slice(3*row,3*row+3);
    s += text(800,751,`${a} × (−1) + ${b} × 0 + ${c} × 1 = ${number(sums[row])}`,64,gold,true);
  } else {
    const expression = `${number(sums[0])} + ${paren(sums[1])} + ${paren(sums[2])}`;
    s += text(800,751,`${expression} = <tspan fill="${mint}">${number(result)}</tspan>`,64,white,true);
  }
  return sharp(Buffer.from(s+"</svg>"));
}

// Display the magnitude of each signed edge response on the same scale.
const size = 144;
const source = await sharp(cat).greyscale().resize(size, size).raw().toBuffer();
const diagonal = [-1,-1,0, -1,0,1, 0,1,1];
for (const [name, kernel, divisor] of [
  ["vertical", horizontal, 3], ["horizontal", vertical, 3],
  ["diagonal", diagonal, 3], ["blur", Array(9).fill(1), 9],
]) {
  const width = size - 2;
  const pixels = cells(width, (y, x) => {
    const response = sum(kernel.map((weight, i) =>
      weight * source[(y + Math.floor(i/3))*size + x + i%3]));
    return Math.round(Math.abs(response) / divisor);
  });
  await sharp(Buffer.from(pixels), {raw: {width, height: width, channels: 1}})
    .webp({lossless: true}).toFile(dir + "/filter-" + name + ".webp");
}

const output = dir + "/convolution";
await frame(0,null,true).webp({lossless:true}).toFile(output+".webp");
const fps = 30;
const video = spawn("ffmpeg",[
  "-loglevel","error","-y","-f","rawvideo","-pixel_format","rgb24","-video_size","1600x960",
  "-framerate",String(fps),"-i","pipe:0",
  "-c:v","libx264","-threads","5","-crf","16","-pix_fmt","yuv420p","-movflags","+faststart",output+".mp4",
], {stdio:["pipe","ignore","inherit"]});
const exit = once(video,"close");
async function hold(index,row,seconds) {
  const rgb = await frame(index,row).removeAlpha().raw().toBuffer();
  for (let i=0;i<Math.round(fps*seconds);i++) {
    if (!video.stdin.write(rgb)) await once(video.stdin,"drain");
  }
}
for (const r of [0,1,2]) await hold(0,r,1.8);
await hold(0,null,2.4);
await hold(1,null,2.2);
for (let i=2;i<9;i++) await hold(i,null,i===8 ? 3 : 1.1);
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
