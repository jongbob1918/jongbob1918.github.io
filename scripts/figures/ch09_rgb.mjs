// node scripts/figures/ch09_rgb.mjs (sharp, ffmpeg, DejaVu Sans)
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import { cat, dir } from "./ch09_cat.mjs";

const stem = dir + "/rgb-convolution";
const n = 60, m = n-2;
const rgb = await sharp(cat).resize(n,n).removeAlpha().raw().toBuffer();
const colors = ["#c03939","#147747","#255bc3"];
const ink = "#202c38", green = "#12653e", blue = "#185baf", gold = "#ffda84";
const weights = [-1,0,1,-1,0,1,-1,0,1];
const patch = (i,c) => weights.map((_,k) =>
  rgb[3*((Math.floor(i/m)+Math.floor(k/3))*n+i%m+k%3)+c]);
// Repeat the vertical edge kernel across RGB, as in ch09_channels.mjs.
const bias = 0;
const map = Buffer.alloc(m*m);
for (let i=0;i<map.length;i++) {
  let sum = bias;
  for (let c=0;c<3;c++) patch(i,c).forEach((v,k)=>sum+=v*weights[k]);
  map[i] = Math.min(255,Math.round(2*Math.abs(sum)/9));
}
const svg = body => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1520" height="1000" viewBox="0 0 760 500" font-family="DejaVu Sans" text-anchor="middle">${body}</svg>`);
const text = (x,y,t,color=ink,size=23) =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${t}</text>`;
const box = (x,y,w,h,fill,stroke="none",sw=1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const line = (d,color="#8494a4",sw=2) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}"/>`;
const dot = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const plane = (data,width,channels,scale) => sharp(data,{raw:{width,height:width,channels}})
  .resize(width*scale,width*scale,{kernel:"nearest"}).png().toBuffer();
const layers = [];
let base = box(0,0,760,500,"white")+text(100,32,"RGB input")+text(242,32,"3 × 3")
  +text(378,32,"1 filter",green)+text(655,32,"Feature map",blue)
  +text(100,481,"60 × 60 × 3",ink,21)+text(378,481,"3 × 3 × 3",green,21)
  +text(655,390,"58 × 58 × 1",blue,21)+box(567,162,176,176,"#edf4fc",blue,2);
for (const [c,color] of colors.entries()) {
  const y = 110+c*140;
  const tinted = rgb.map((_,i)=>Math.round(rgb[3*Math.floor(i/3)+c]*(i%3===c?1:0.36)));
  layers.push({input:await plane(tinted,n,3,4),left:80,top:2*(y-60)});
  base += text(20,y+8,"RGB"[c],color,24)+text(308,y+8,"×",ink,26);
  for (const [k,w] of weights.entries()) {
    const x = 333+30*(k%3), top = y-45+30*Math.floor(k/3);
    base += box(x,top,30,30,["#e2f5e8","white","#a5dfb7"][w+1],"#57966f")
      +text(x+15,top+22,w<0?"−1":w,green,19);
  }
  base += line(`M435 ${y}Q465 ${y} 499 250`);
}
base += line("M326 53h-5v394h5 M430 53h5v394h-5",green)
  +line("M499 185v35m-6 -7 6 7 6 -7 M525 250h32m-8 -8 8 8 -8 8",ink)
  +text(525,177,`b = ${bias}`,ink,20)+dot(499,250,25,blue)+dot(499,250,23,"white")+text(499,259,"+",blue,29);
layers.push({input:await plane(map,m,1,6),left:1136,top:326});
const background = await sharp(svg(base)).composite(layers).png().toBuffer();

async function frame(i, progress=1, complete=false) {
  const col=i%m, row=Math.floor(i/m), written=progress===1;
  let body="";
  for (const [c,color] of colors.entries()) {
    const y=110+c*140, x=40+col*2, top=y-60+row*2;
    if (!complete) {
      body+=line(`M${x+6} ${top}L197 ${y-45} M${x+6} ${top+6}L197 ${y+45}`,gold,1.4)
        +box(x,top,6,6,"none","#151922",4)+box(x,top,6,6,"none",gold,2);
    }
    patch(i,c).forEach((v,k)=>{
      const fill=[0,1,2].map(j=>Math.round(v*(j===c?1:0.36)));
      body+=box(197+30*(k%3),y-45+30*Math.floor(k/3),30,30,`rgb(${fill})`,"white");
    });
    if (!written) {
      const t=Math.min(1,progress*1.5);
      if (t<1) body+=dot(435+60*t+4*t*t,y+(250-y)*t*t,6,color);
    }
  }
  const count = i+Number(written), u=568+3*(count%m), v=163+3*Math.floor(count/m);
  if (!complete) {
    body+=box(u,v,742-u,3,"#edf4fc")+box(568,v+3,174,Math.max(0,334-v),"#edf4fc");
    const a=569.5+3*col, b=164.5+3*row;
    if (!written && progress<2/3) body+=dot(499,190+90*progress,5,ink);
    if (written) body+=dot(a,b,5,blue)+dot(a,b,3,gold);
    else if (progress>=2/3) {
      const t=progress*3-2;
      body+=dot(499+(a-499)*t,250+(b-250)*t,6,blue);
    }
  }
  return sharp(background).composite([{input:svg(body)}]).png().toBuffer();
}
const frames=[];
async function show(i,repeat=1,t=1,done=false) {
  const png=await frame(i,t,done);
  for (let j=0;j<repeat;j++) frames.push(png);
}
const focus=21*m+44;
await sharp(await frame(focus)).webp({lossless:true}).toFile(stem+".webp");
// Slow down for individual values, skipping ahead between sampled scan positions.
async function detail(i) {
  await show(i,6,0);
  for(let j=1;j<18;j++) await show(i,1,j/18);
  await show(i,9);
}
await detail(0);
await detail(1);
for(let i=2;i<focus;i+=41) await show(i,2);
await detail(focus);
for(let i=focus+1;i<m*m-1;i+=41) await show(i,2);
await show(m*m-1,30,1,true);
execFileSync("ffmpeg",["-loglevel","error","-y","-framerate","24","-f","image2pipe","-i","pipe:0",
  "-c:v","libx264","-pix_fmt","yuv420p","-crf","16","-movflags","+faststart",stem+".mp4"],
  {input:Buffer.concat(frames)});
