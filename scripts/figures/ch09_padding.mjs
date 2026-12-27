// Run with node scripts/figures/ch09_padding.mjs (requires sharp and ffmpeg).
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const dir = "site/public/images/notes/cnn";
const gold = "#ffda84", white = "#f1f5f9";
const start = (h,background="white") => `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="${h}" viewBox="0 0 760 ${h}">
<rect width="760" height="${h}" fill="${background}"/>`;
const text = (x,y,str,color=white,size=30) =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-family="DejaVu Sans, sans-serif" text-anchor="middle">${str}</text>`;
const box = (x,y,d,fill="#223142",stroke="#627284",width=1) =>
  `<rect x="${x}" y="${y}" width="${d}" height="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const line = (path,color="#adbbca") => `<path d="${path}" stroke="${color}" stroke-width="3" fill="none"/>`;
const arrow = (x,y,color) => line(`M${x} ${y}h72m-12 -12l12 12 -12 12`,color);
function grid(n, draw) {
  return Array.from({length:n*n}, (_,i)=>draw(i%n, Math.floor(i/n), i)).join("\n");
}

// Use the projection of filter-window.svg and keep labels upright.
const ink = "#202c38", green = "#12653e", blue = "#185baf";
function plane(cx,cy,n,d,draw,window) {
  const half = n*d/2;
  const tiles = grid(n,(x,y,i)=>draw(x*d,y*d,i));
  const border = window ? box(window[0]*d,window[1]*d,3*d,"none",green,d<20?2:2.5) : "";
  return `<g transform="translate(${cx} ${cy}) matrix(1 -0.326087 0 0.978261 0 0) translate(${-half} ${-half})" stroke-linejoin="round">${tiles}${border}</g>`;
}
function inputPlane(cx,cy,d,window,mark=()=>"") {
  return plane(cx,cy,5,d,(x,y,i)=>{
    const col = i%5, row = Math.floor(i/5);
    const covered = window && col>=window[0] && col<window[0]+3 && row>=window[1] && row<window[1]+3;
    return box(x,y,d,covered?"#b7e5c4":"#edf0f2",covered?"#36825a":"#87919b")
      +mark(x+d/2,y+d/2,i,covered);
  },window);
}

// Each valid placement contributes one cell to the next layer.
function scan(step) {
  const output = (cx,n,index) => {
    const filtered = n===3 && step===9;
    return plane(cx,168,n,36,(x,y,i)=>{
      if (filtered) return box(x,y,36,"#b7e5c4","#36825a");
      return box(x,y,36,i===index?blue:i<index?"#c8e2ff":"#f5f8fc","#91accb");
    },filtered ? [0,0] : null);
  };
  return start(300,"white")
    +inputPlane(146,168,36,step<9 ? [step%3,Math.floor(step/3)] : null)
    +output(460,3,step)+output(686,1,step-9)
    +text(146,34,"5 × 5",ink,26)+text(460,34,"3 × 3",ink,26)+text(686,34,"1 × 1",ink,26)
    +arrow(279,168,ink)+arrow(553,168,ink)+'</svg>';
}
const raster = i => sharp(Buffer.from(scan(i)), {density:144});
await raster(9).webp({lossless:true}).toFile(dir+"/shrink.webp");
const frames = [];
for (let i=0;i<10;i++) {
  const png = await raster(i).png().toBuffer();
  for (let j=0;j<(i===9 ? 5 : i===8 ? 3 : 1);j++) frames.push(png);
}
execFileSync("ffmpeg",["-loglevel","error","-y","-framerate","5/3","-f","image2pipe","-i","pipe:0",
  "-r","30","-c:v","libx264","-pix_fmt","yuv420p","-crf","16","-movflags","+faststart",dir+"/shrink.mp4"],
  {input:Buffer.concat(frames)});

// Show the nine windows and tally exactly the cells shaded in each one.
const counts = Array(25).fill(0);
let hits = start(380,"white");
hits += grid(3,(col,row)=>inputPlane(73+116*col,70+120*row,16,[col,row],(x,y,i,covered)=>{
  if (covered) counts[i]++;
  if (i!==0 && i!==12) return "";
  const color = i===0 ? gold : green;
  return `<circle transform="translate(${x} ${y}) matrix(1 0.333333 0 1.022222 0 0)" r="5.5" fill="${covered ? color : "white"}" stroke="${i===0?"#996700":"white"}" stroke-width="1.5"/>`;
}));
hits += line("M382 190h56m-12 -12l12 12 -12 12",ink);
const shades = {1:"#f5f8fc",2:"#e6f2ff",3:"#d5e9ff",4:"#c2deff",6:"#98c6fb"};
hits += grid(5,(x,y,i)=>{
  const n = counts[i], a = 462+54*x, b = 55+54*y;
  const accent = i===0 ? gold : i===12 ? green : null;
  return box(a,b,54,accent || shades[n],"#91accb")
    +text(a+27,b+37,n,i===12 ? white : ink);
});
await writeFile(dir+"/filter-coverage.svg",hits+"</svg>\n");

// A valid window includes the original corner when its origin is at or before it.
const coversCorner = (col,row,pad) => col<=pad && row<=pad;
function featureMap(left,top,d,pad) {
  const n=3+2*pad;
  return grid(n,(c,r)=>{
    const marked = coversCorner(c,r,pad);
    const fill = marked ? "#78b1ef" : "#c8e2ff";
    return box(left+c*d,top+r*d,d,fill,"#91accb");
  });
}

let comparison = start(436);
for (const pad of [0,1]) {
  const cy=109+218*pad, n=5+2*pad, out=n-2;
  const left=302-14*n, top=cy-14*n;
  comparison+=text(98,cy+8,"Padding "+pad,ink,23);
  comparison+=grid(n,(c,r)=>{
    const a=left+c*28, b=top+r*28;
    const edge=c<pad || r<pad || c>=n-pad || r>=n-pad;
    return box(a,b,28,edge?"white":"#edf0f2","#87919b")
      +(edge?text(a+14,b+20,"0","#526577",17):"");
  });
  comparison+=box(232,cy-70,140,"none","#536577",1.5);
  comparison+=text(461,cy-16,"3 × 3",green,21)+arrow(425,cy,ink);
  comparison+=featureMap(601-14*out,cy-14*out,28,pad);
  comparison+=text(601,cy+14*out+28,out+" × "+out,ink,22);
  comparison+=text(714,cy+8,(pad+1)**2+"×",blue,24);
}
await writeFile(dir+"/padding-comparison.svg",comparison+"</svg>\n");
