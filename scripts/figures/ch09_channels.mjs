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
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1520" height="640" viewBox="0 0 760 320" font-family="DejaVu Sans" text-anchor="middle">`;
svg += rect(0,0,760,320,"white");
svg += label(115,35,"RGB input",ink)+label(380,35,"Conv layer",green)+label(645,35,"Feature maps",blue);
svg += label(115,300,"144 × 144 × 3",ink)+label(380,300,"3 × 3 × 3",green)+label(645,300,"142 × 142 × 3",blue);
svg += label(380,101,"3 filters",green,21);
svg += '<path d="M228 165h37m-9 -9l9 9 -9 9 M495 165h37m-9 -9l9 9 -9 9" fill="none" stroke="#526577" stroke-width="2.5"/>';

// Display three distinct kernels, each with three planes of weights.
for (const [i,weights] of filters.entries()) {
  for (const shift of [14,7,0]) {
    weights.forEach((weight,k)=>{
      const x=278+72*i+shift+15*(k%3), y=150-shift+15*Math.floor(k/3);
      svg += rect(x,y,15,15,["#e2f5e8","white","#8ed3a6"][weight+1],"#478b63");
    });
  }
}

// Draw the rear planes first. The corner tabs identify each channel.
for (let i=2;i>=0;i--) {
  const channel = rgb.map((v,k)=>k%3===i?v:Math.round(rgb[k-k%3+i]*0.25));
  const photo = await sharp(channel,{raw:{width:144,height:144,channels:3}}).png().toBuffer();
  const map = await edgeMap(filters[i]);
  const y = 118-28*i;
  for (const [x,data,color,tag] of [[14+28*i,photo,colors[i],"RGB"[i]],[544+28*i,map,blue,i+1]]) {
    svg += rect(x,y,146,146,color);
    svg += `<image x="${x+2}" y="${y+2}" width="142" height="142" href="data:image/png;base64,${data.toString("base64")}"/>`;
    svg += rect(x+120,y,26,26,color)+label(x+133,y+20,tag,"white",18);
  }
}
await sharp(Buffer.from(svg+"</svg>")).webp({lossless:true}).toFile(dir+"/filter-maps.webp");
