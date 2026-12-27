// Run after ch09_convolution.mjs to reuse the same edge responses.
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import { cat, dir } from "./ch09_cat.mjs";

const gold = "#ffda84", mint = "#83efda";
const start = (height,background="#090e14") => `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="${height}" viewBox="0 0 760 ${height}">
<rect width="100%" height="100%" fill="${background}"/>`;
const label = (x,y,str,fill="#f1f5f9",size=27) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-family="Arial, sans-serif" text-anchor="middle">${str}</text>`;
const rect = (x,y,w,h,fill,stroke,width=1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const line = (d,color="#94a3b8") => `<path d="${d}" stroke="${color}" stroke-width="2.5" fill="none"/>`;
function grid(n, cell) {
  return Array.from({length:n*n}, (_,i)=>cell(i%n,Math.floor(i/n))).join("\n");
}

const ink = "#202c38";
let s = start(546,"white");
for (const [cx,pad,stride] of [[130,0,1],[380,1,1],[630,1,2]]) {
  const n = 5 + 2*pad, count = Math.floor((n-3)/stride)+1;
  const left = cx - 14*n, top = 179 - 14*n;
  s += label(cx,31,'Padding '+pad,ink) + label(cx,59,'Stride '+stride,ink);
  s += grid(n, (x,y)=>{
    const border = pad && (x===0 || y===0 || x===n-1 || y===n-1);
    const a = left+28*x, b = top+28*y;
    const inside = x<3 && y<3;
    return rect(a,b,28,28,inside?'#b7e5c4':border?'white':'#edf0f2',inside?'#36825a':'#87919b')
      + (border ? label(a+14,b+20,'0','#526577',17) : '');
  });
  if (pad) s += rect(left+28,top+28,140,140,'none','#536577',1.5);
  s += rect(left,top,84,84,'none','#12653e',3);
  s += grid(count,(x,y)=>`<circle cx="${left+42+28*x*stride}" cy="${top+42+28*y*stride}" r="6" fill="${gold}" stroke="#996700" stroke-width="1.5"/>`);
  s += line(`M${cx} 296v36m-9 -9l9 9 9 -9`,ink);
  s += grid(count,(x,y)=>rect(cx+26*(x-count/2),416+26*(y-count/2),26,26,'#c8e2ff','#91accb'));
  s += label(cx,524,count+' × '+count,ink,28);
}
await writeFile(dir+'/padding-stride.svg',s+'</svg>\n');

let flow = start(478);
flow += label(114,45,'Input') + label(377,45,'Filters',gold) + label(625,45,'Feature maps',mint);
flow += line('M200 263H274 M238 129V397 M238 129H274 M238 397H274');
const layers = [{input:await sharp(cat).greyscale().resize(172).png().toBuffer(),left:28,top:177}];
for (const [name,y] of [['Vertical',129],['Horizontal',263],['Diagonal',397]]) {
  flow += line(`M263 ${y-9}l11 9 -11 9 M482 ${y}H550m-10 -9l10 9 -10 9`);
  flow += rect(285,y-33,184,66,'#282417',gold,2)+label(377,y+8,name,gold,28);
  flow += rect(564,y-61,122,122,'none',mint,2);
  layers.push({input:await sharp(dir+'/filter-'+name.toLowerCase()+'.webp').resize(120).png().toBuffer(),left:565,top:y-60});
}
await sharp(Buffer.from(flow+'</svg>')).composite(layers).webp({lossless:true}).toFile(dir+'/filter-maps.webp');
