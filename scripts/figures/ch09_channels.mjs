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
const green = '#12653e', blue = '#185baf';
const edges = [
  {name:'Vertical', weights:[-1,0,1, -1,0,1, -1,0,1], angle:90, point:[44,10]},
  {name:'Horizontal', weights:[-1,-1,-1, 0,0,0, 1,1,1], angle:0, point:[91,92]},
  {name:'Diagonal', weights:[-1,-1,0, -1,0,1, 0,1,1], angle:-45, point:[106,53]},
];
let flow = start(562,'white');
flow += label(80,36,'Input',ink,23) + label(241,36,'Edge filters',green,23)
  + label(409,36,'Feature maps',blue,23) + label(650,36,'Output',blue,23);
flow += line('M152 304H167 M167 134V474 M482 134H501V474H482 M482 304H539m-9 -8l9 8 -9 8','#687987');
flow += label(80,405,'144 × 144 × 1',ink,20) + label(650,432,'142 × 142 × 3',blue,21);
const layers = [{input:await sharp(cat).greyscale().resize(144).png().toBuffer(),left:8,top:232}];
const stack = [];
let markers = '';
const ring = (x,y) => `<circle cx="${x}" cy="${y}" r="10" fill="none" stroke="${gold}" stroke-width="2.5"/>`;
const badge = (x,y,n) => rect(x,y,24,24,blue,'none') + label(x+12,y+19,n,'white',19);
for (const [i,{name,weights,angle,point:[u,v]}] of edges.entries()) {
  const y = 134 + i*170;
  flow += line(`M167 ${y}h18m-7 -7l7 7 -7 7 M297 ${y}h31m-8 -7l8 7 -8 7`,'#687987');
  flow += grid(3,(c,r)=>{
    const w = weights[3*r+c], x = 193+32*c, top = y-59+32*r;
    return rect(x,top,32,32,['#e2f5e8','white','#a5dfb7'][w+1],'#57966f')
      + label(x+16,top+23,w<0?'−1':w,green,21);
  });
  flow += `<path d="M177 ${y+59}h18" stroke="${green}" stroke-width="3" stroke-linecap="round" transform="rotate(${angle} 186 ${y+59})"/>`;
  flow += label(262,y+65,name+' edge',green,18);
  flow += rect(336,y-73,146,146,'none',blue,2);
  // Same brightness gain for all three absolute responses.
  const input = await sharp(dir+'/filter-'+name.toLowerCase()+'.webp').linear(2).png().toBuffer();
  layers.push({input,left:338,top:y-71});
  // Valid convolution crops one pixel on every side of the 144 px input.
  markers += ring(9.5+u,233.5+v) + ring(338.5+u,y-70.5+v) + badge(458,y-73,i+1);

  // Draw the last channel first so each opaque plane keeps its own values.
  const left = 550+26*i, top = 256-26*i;
  const frame = await sharp(input).extend({top:3,bottom:3,left:3,right:3,background:blue})
    .png().toBuffer();
  stack.unshift({input:frame,left,top});
  markers += badge(left+124,top,i+1);
}
layers.push(...stack,{input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="760" height="562">${markers}</svg>`),left:0,top:0});
await sharp(Buffer.from(flow+'</svg>')).composite(layers).webp({lossless:true}).toFile(dir+'/filter-maps.webp');
