import { execFileSync } from "node:child_process";
import sharp from "sharp";
import { cat, dir } from "./ch09_cat.mjs";

const ink = "#202c38", green = "#12653e", blue = "#185baf";
const colors = ["#c03939","#147747","#255bc3"];
const filters = [
  [-1,0,1, -1,0,1, -1,0,1],
  [-1,-1,-1, 0,0,0, 1,1,1],
  [-1,-1,0, -1,0,1, 0,1,1],
];
const rgb = await sharp(cat).resize(144).removeAlpha().raw().toBuffer();
// Each example filter repeats its spatial weights across R, G and B.
function edgeMap(weights) {
  const pixels = Buffer.alloc(142*142);
  const values = new Int16Array(142*142);
  for (let y=0;y<142;y++) for (let x=0;x<142;x++) {
    let response = 0;
    for (let k=0;k<9;k++) {
      const offset = ((y+Math.floor(k/3))*144+x+k%3)*3;
      response += weights[k]*(rgb[offset]+rgb[offset+1]+rgb[offset+2]);
    }
    // Scale the absolute sum of nine positive and nine negative terms for display.
    values[y*142+x] = response;
    pixels[y*142+x] = Math.min(255,Math.round(2*Math.abs(response)/9));
  }
  return {values, image:sharp(pixels,{raw:{width:142,height:142,channels:1}}).png().toBuffer()};
}

const label = (x,y,str,color,size=23) =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${str}</text>`;
const rect = (x,y,w,h,fill,stroke="none") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}"/>`;
const stem = dir+"/filter-maps";
const maps = filters.map(edgeMap);
const photos = [], outputs = [];
for (let i=0;i<3;i++) {
  const channel = rgb.map((v,k)=>k%3===i?v:Math.round(rgb[k-k%3+i]*0.25));
  photos.push((await sharp(channel,{raw:{width:144,height:144,channels:3}}).png().toBuffer()).toString("base64"));
  outputs.push((await maps[i].image).toString("base64"));
}
const tile = (x,y,data,color,tag,size) =>
  rect(x-2,y-2,size+4,size+4,color)
  + `<image x="${x}" y="${y}" width="${size}" height="${size}" href="data:image/png;base64,${data}"/>`
  + rect(x+size-22,y-2,24,24,color)+label(x+size-10,y+17,tag,"white",18);
const path = d => `<path d="${d}" fill="none" stroke="#637789" stroke-width="2.2" stroke-linejoin="round"/>`;
const dot = (x,y) => `<circle cx="${x}" cy="${y}" r="4" fill="#ffda84" stroke="#865e00"/>`;
const mix = (a,b,t)=>a+(b-a)*t;
const ease = t=>t*t*(3-2*t);
const height=592;
const center=310;
const row=i=>center+170*(i-1);
let base = rect(0,0,760,height,"white")
  + label(117,34,"RGB input",ink)+label(377,34,"3×3, 3",green)+label(640,34,"Feature maps",blue)
  + label(117,451,"144 × 144 × 3",ink,21)+label(377,60,"3 × 3 × 3",green,19);
for(let i=2;i>=0;i--) base+=tile(15+30*i,268-30*i,photos[i],colors[i],"RGB"[i],144);
base+=path("M221 310H258 M258 140V480");
for(const [i,weights] of filters.entries()){
  const y=row(i);
  base+=path(`M258 ${y}H309m-9 -8l9 8 -9 8`);
  for (const shift of [18,9,0]) {
    weights.forEach((w,k)=>{
      const x=326+shift+28*(k%3), top=y-33-shift+28*Math.floor(k/3);
      base+=rect(x,top,28,28,["#e2f5e8","white","#8ed3a6"][w+1],"#478b63");
      if(!shift) base+=label(x+14,top+20,w<0?"−1":w,green,18);
    });
  }
  base+=label(377,y+75,"Filter "+(i+1),green,17);
}

// Enlarge the same 3×3 patch from each input plane on every branch.
function patch(index,x,y) {
  let s="";
  for(let c=0;c<3;c++) {
    const left=x-27+19*c;
    s+=rect(left-1,y-9,18,18,colors[c]);
    for(let k=0;k<9;k++) {
      const v=rgb[3*((Math.floor(index/142)+Math.floor(k/3))*144+index%142+k%3)+c];
      const tint=[0,1,2].map(j=>j===c?v:Math.round(v*.25));
      s+=rect(left+5.3*(k%3),y-8+5.3*Math.floor(k/3),5.4,5.4,"rgb("+tint+")");
    }
  }
  return s;
}

function frame(index,phase=1,stack=0) {
  const done=index>=142*142, col=index%142, r=Math.floor(index/142);
  let s=base;
  if(!done) {
    const x=15+col,y=268+r;
    s+=rect(x-3,y-3,9,9,"none","#ffda84")+rect(x,y,3,3,"#ffda84");
  }
  for(let i=2;i>=0;i--) {
    const y=row(i), x=mix(569,541+28*i,stack), top=mix(y-71,267-28*i,stack);
    s+=`<g opacity="${1-stack}">`+path(`M440 ${y}H554m-9 -8l9 8 -9 8`)+"</g>";
    if(!done && phase<.5) {
      const t=ease(phase*2);
      s+=patch(index,mix(250,298,Math.max(0,2*t-1)),mix(center,y,Math.min(1,2*t)));
    }
    if(!done && phase>=.5 && phase<1) {
      const t=ease(2*phase-1), a=mix(466,530,t);
      s+=rect(a-32,y-15,64,30,"white")+label(a,y+7,maps[i].values[index],blue,19);
    }
    s+=tile(x,top,outputs[i],blue,i+1,142);
    if(!done) {
      const filled=col+(phase>=1?1:0);
      s+=rect(x+filled,top+r,142-filled,1,"#eef5ff")+rect(x,top+r+1,142,141-r,"#eef5ff");
      s+=rect(x+120,top-2,24,24,blue)+label(x+132,top+17,i+1,"white",18);
      if(phase>=1) s+=dot(x+col+.5,top+r+.5);
    }
  }
  if(stack>0) s+=`<g opacity="${stack}">`+label(640,451,"142 × 142 × 3",blue,21)+"</g>";
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="888" viewBox="0 0 760 ${height}" font-family="DejaVu Sans" text-anchor="middle">${s}</svg>`));
}
const end=142*142;
await frame(end).webp({lossless:true}).toFile(stem+".webp");
const frames=[];
async function show(index,phase=1,stack=0,hold=1) {
  const png=await frame(index,phase,stack).png().toBuffer();
  for(let j=0;j<hold;j++) frames.push(png);
}
// Sample the raster scan, pausing twice to follow a patch through all filters.
let last=0;
for(const focus of [10*142+44,53*142+106,end]) {
  for(let i=last;i<focus;i+=191) await show(i);
  if(focus!==end) {
    for(let j=0;j<36;j++) await show(focus,j/36);
    await show(focus,1,0,10);
  }
  last=focus+1;
}
await show(end,1,0,32);
for(let j=1;j<24;j++) await show(end,1,ease(j/24));
await show(end,1,1,42);
execFileSync("ffmpeg",["-loglevel","error","-y","-framerate","24","-f","image2pipe","-i","pipe:0",
  "-c:v","libx264","-pix_fmt","yuv420p","-crf","16","-movflags","+faststart",stem+".mp4"],
  {input:Buffer.concat(frames)});
