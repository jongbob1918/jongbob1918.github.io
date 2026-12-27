// Run with node scripts/figures/ch09_padding.mjs (requires sharp and ffmpeg).
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const dir = "site/public/images/notes/cnn";
const gold = "#ffda84", mint = "#83efda", white = "#f1f5f9";
const start = h => `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="${h}" viewBox="0 0 760 ${h}">
<rect width="760" height="${h}" fill="#090e14"/>`;
const text = (x,y,str,color=white,size=30) =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-family="DejaVu Sans, sans-serif" text-anchor="middle">${str}</text>`;
const box = (x,y,d,fill="#223142",stroke="#627284",width=1) =>
  `<rect x="${x}" y="${y}" width="${d}" height="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const line = (path,color="#adbbca") => `<path d="${path}" stroke="${color}" stroke-width="3" fill="none"/>`;
const arrow = (x,y) => line(`M${x} ${y}h72m-12 -12l12 12 -12 12`);
function grid(n, draw) {
  return Array.from({length:n*n}, (_,i)=>draw(i%n, Math.floor(i/n), i)).join("\n");
}

// Each valid placement contributes one cell to the next layer.
function scan(step) {
  let s = start(300);
  s += grid(5,(x,y)=>box(36+44*x,66+44*y,44));
  s += grid(3,(x,y,i)=>{
    const fill = i === step ? mint : i < step ? "#18524d" : "#101820";
    return box(394+44*x,110+44*y,44,fill,i<=step ? mint : "#536577");
  });
  s += box(664,154,44,step===9 ? mint : "#101820",step===9 ? mint : "#536577");
  if (step<9) {
    s += box(36+44*(step%3),66+44*Math.floor(step/3),132,"#ffda8426",gold,4);
  } else {
    s += box(394,110,132,"#ffda8426",gold,4);
  }
  return s + text(146,42,"5 × 5")+text(460,42,"3 × 3")+text(686,42,"1 × 1")
    +arrow(289,176)+arrow(559,176)+'</svg>';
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
let hits = start(380);
hits += grid(3,(col,row)=>{
  const left = 40+116*col, top = 24+116*row;
  const cells = grid(5,(x,y,i)=>{
    const covered = x>=col && x<col+3 && y>=row && y<row+3;
    if (covered) counts[i]++;
    const a = left+x*20, b = top+y*20;
    const mark = i===0 ? gold : i===12 ? mint : null;
    return box(a,b,20,covered ? "#466582" : "#182431","#0a111b",1.5)
      + (mark ? `<circle cx="${a+10}" cy="${b+10}" r="6" fill="${covered ? mark : "none"}" stroke="${mark}" stroke-width="2"/>` : "");
  });
  return cells+box(left+20*col,top+20*row,60,"none","#c2dcf4",2);
});
hits += line("M393 190h46m-12 -12l12 12 -12 12");
const shades = {1:"#1c2939",2:"#23354a",3:"#2b425b",4:"#344f6b",6:"#466582"};
hits += grid(5,(x,y,i)=>{
  const n = counts[i], a = 462+54*x, b = 55+54*y;
  const accent = i===0 ? gold : i===12 ? mint : null;
  return box(a,b,54,accent || shades[n],"#090e14",2)
    +text(a+27,b+37,n,accent ? "#090e14" : white);
});
await writeFile(dir+"/filter-coverage.svg",hits+"</svg>\n");

// Match the numeric input in ch09_convolution.mjs.
const values = ["12301","01112","12213","20131","31022"];
let pad = start(360);
for (const [cx,p] of [[174,0],[569,1]]) {
  const n=5+2*p;
  pad += text(cx,40,n+" × "+n);
  pad += grid(n,(x,y)=>{
    const a=cx+(x-n/2)*42, b=203+(y-n/2)*42;
    const value=values[y-p]?.[x-p];
    return box(a,b,42,value===undefined ? "#403422" : "#223142")
      +text(a+21,b+30,value??"0",value===undefined ? gold : white,26);
  });
}
await writeFile(dir+"/zero-padding.svg",pad+arrow(314,203)+"</svg>\n");
