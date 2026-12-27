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
  for (let y=0;y<142;y++) for (let x=0;x<142;x++) {
    let response = 0;
    for (let k=0;k<9;k++) {
      const offset = ((y+Math.floor(k/3))*144+x+k%3)*3;
      response += weights[k]*(rgb[offset]+rgb[offset+1]+rgb[offset+2]);
    }
    // Scale the absolute sum of nine positive and nine negative terms for display.
    pixels[y*142+x] = Math.min(255,Math.round(2*Math.abs(response)/9));
  }
  return sharp(pixels,{raw:{width:142,height:142,channels:1}}).png().toBuffer();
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
  outputs.push((await maps[i]).toString("base64"));
}
const tile = (x,y,data,color,tag,size) =>
  rect(x-2,y-2,size+4,size+4,color)
  + `<image x="${x}" y="${y}" width="${size}" height="${size}" href="data:image/png;base64,${data}"/>`
  + rect(x+size-22,y-2,24,24,color)+label(x+size-10,y+17,tag,"white",18);
const path = d => `<path d="${d}" fill="none" stroke="#637789" stroke-width="2.2" stroke-linejoin="round"/>`;
const mix = (a,b,t)=>a+(b-a)*t;
const ease = t=>t*t*(3-2*t);
const height=592;
const center=310;
const row=i=>center+170*(i-1);
let base = rect(0,0,760,height,"white")
  + label(117,34,"RGB input",ink)+label(377,34,"3×3, 3",green)+label(640,34,"Feature maps",blue)
  + label(117,60,"144 × 144 × 3",ink,19)+label(377,60,"3 × 3 × 3",green,19);
const inputX=43;
const junction=225;
for(let c=0;c<3;c++){
  const y=row(c);
  base+=tile(inputX,y-72,photos[c],colors[c],"RGB"[c],144);
  base+=path(`M189 ${y}H${junction}V${center}`);
}
base+=path("M225 310H264 M264 140V480");
for(const [i,weights] of filters.entries()){
  const y=row(i);
  base+=path(`M264 ${y}H309m-9 -8l9 8 -9 8`);
  for (const shift of [18,9,0]) {
    weights.forEach((w,k)=>{
      const x=326+shift+28*(k%3), top=y-33-shift+28*Math.floor(k/3);
      base+=rect(x,top,28,28,["#e2f5e8","white","#8ed3a6"][w+1],"#478b63");
      if(!shift) base+=label(x+14,top+20,w<0?"−1":w,green,18);
    });
  }
  base+=label(377,y+75,"Filter "+(i+1),green,17);
}

// Reveal one filter at a time for clarity. The three convolutions are independent.
function frame(active,rows,stack=0) {
  let s=base;
  if(active<3){
    const y=row(active);
    // Each pair of output rows uses the same four input rows in all three channels.
    for(let c=0;c<3;c++){
      const cy=row(c);
      s+=rect(inputX,cy-72+rows-2,144,4,"#ffda8440","#ffda84");
      s+=`<path d="M189 ${cy}H${junction}V${center}" stroke="${colors[c]}" stroke-width="3" fill="none"/>`;
    }
    s+=`<path d="M225 310H264V${y}H309m-9 -8l9 8 -9 8" stroke="${green}" stroke-width="3" fill="none"/>`;
    s+=rect(321,y-56,112,112,"none",green);
    const t=(rows/2%24)/24;
    const span=Math.abs(y-center);
    const d=t*(84+span);
    const a=junction+Math.min(d,39)+Math.max(0,d-39-span);
    const b=center+Math.sign(y-center)*Math.min(span,Math.max(0,d-39));
    for(let c=0;c<3;c++) s+=rect(a-4,b-9+6*c,8,6,colors[c]);
  }
  for(let i=2;i>=0;i--){
    const y=row(i), x=mix(569,541+28*i,stack), top=mix(y-71,267-28*i,stack);
    s+=`<g opacity="${1-stack}">`+path(`M440 ${y}H554m-9 -8l9 8 -9 8`)+"</g>";
    if(active===i) s+=`<circle cx="${446+98*(rows/2%24)/24}" cy="${y}" r="5" fill="${blue}"/>`;
    s+=tile(x,top,outputs[i],blue,i+1,142);
    if(i>=active){
      const filled=i===active?rows:0;
      s+=rect(x,top+filled,142,142-filled,"#eef5ff");
      s+=rect(x+120,top-2,24,24,blue)+label(x+132,top+17,i+1,"white",18);
    }
  }
  if(stack>0) s+=`<g opacity="${stack}">`+label(640,451,"142 × 142 × 3",blue,21)+"</g>";
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="888" viewBox="0 0 760 ${height}" font-family="DejaVu Sans" text-anchor="middle">${s}</svg>`));
}
const frames=[];
for(let i=0;i<3;i++) {
  for(let rows=2;rows<=142;rows+=2) frames.push(await frame(i,rows).png().toBuffer());
}
for(let j=1;j<=24;j++) frames.push(await frame(3,142,ease(j/24)).png().toBuffer());
frames.push(...Array(59).fill(frames.at(-1)));
execFileSync("ffmpeg",["-loglevel","error","-y","-framerate","48","-f","image2pipe","-i","pipe:0",
  "-c:v","libx264","-pix_fmt","yuv420p","-crf","16","-movflags","+faststart",stem+".mp4"],
  {input:Buffer.concat(frames)});
await frame(3,142).webp({lossless:true}).toFile(stem+".webp");
