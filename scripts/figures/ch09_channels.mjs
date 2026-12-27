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
  // Show one horizontal stride, measured from the kernel's right edge.
  s += `<path d="M${left+84} ${top+42}h${28*stride}m-8 -7l8 7 -8 7" fill="none" stroke="#12653e" stroke-width="3" stroke-linejoin="round"/>`;
  s += line(`M${cx} 296v36m-9 -9l9 9 9 -9`,ink);
  s += grid(count,(x,y)=>rect(cx+26*(x-count/2),416+26*(y-count/2),26,26,'#c8e2ff','#91accb'));
  s += label(cx,524,count+' × '+count,ink,28);
}
await writeFile(dir+'/padding-stride.svg',s+'</svg>\n');

const green = '#12653e', blue = '#185baf';
const edges = [
  {name:'Vertical', weights:[-1,0,1, -1,0,1, -1,0,1], angle:90, point:[44,10]},
  {name:'Horizontal', weights:[-1,-1,-1, 0,0,0, 1,1,1], angle:0, point:[91,92]},
  {name:'Diagonal', weights:[-1,-1,0, -1,0,1, 0,1,1], angle:-45, point:[106,53]},
];
let flow = start(562,'white');
flow += label(117,36,'Input',ink,25) + label(408,36,'Edge filters',green,25)
  + label(657,36,'Feature maps',blue,25);
flow += line('M218 304H252 M252 134V474','#687987');
const layers = [{input:await sharp(cat).greyscale().resize(202).png().toBuffer(),left:16,top:203}];
let markers = '';
const ring = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${gold}" stroke-width="2.5"/>`;
for (const [i,{name,weights,angle,point:[u,v]}] of edges.entries()) {
  const y = 134 + i*170;
  flow += line(`M252 ${y}h28m-9 -8l9 8 -9 8 M532 ${y}h34m-9 -8l9 8 -9 8`,'#687987');
  flow += grid(3,(c,r)=>{
    const w = weights[3*r+c], x = 296+34*c, top = y-51+34*r;
    return rect(x,top,34,34,['#e2f5e8','white','#a5dfb7'][w+1],'#57966f')
      + label(x+17,top+24,w<0?'−1':w,green,21);
  });
  flow += `<path d="M447 ${y-24}h34" stroke="${green}" stroke-width="5" stroke-linecap="round" transform="rotate(${angle} 464 ${y-24})"/>`;
  flow += label(464,y+20,name,green,22)+label(464,y+44,'edge',green,22);
  flow += rect(584,y-73,146,146,'none',blue,2);
  // Same brightness gain for all three absolute responses.
  const input = await sharp(dir+'/filter-'+name.toLowerCase()+'.webp').linear(2).png().toBuffer();
  layers.push({input,left:586,top:y-71});
  // Valid convolution crops one pixel on every side of the 144 px input.
  markers += ring(16+(u+1.5)*202/144,203+(v+1.5)*202/144,13)
    + ring(586+u+.5,y-71+v+.5,10);
}
layers.push({input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="760" height="562">${markers}</svg>`),left:0,top:0});
await sharp(Buffer.from(flow+'</svg>')).composite(layers).webp({lossless:true}).toFile(dir+'/filter-maps.webp');
