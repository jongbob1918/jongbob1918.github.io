// Run with node scripts/figures/ch09_padding.mjs (requires sharp and ffmpeg).
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const dir = "site/public/images/notes/cnn";
const gold = "#ffda84", mint = "#83efda", white = "#f1f5f9";
const start = (h,background="#090e14") => `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="${h}" viewBox="0 0 760 ${h}">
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

// The original top-left pixel stays in place as the zero border appears.
const values = ["12301","01112","12213","20131","31022"];
function paddingFrame(pad, step, borderOpacity=1) {
  const n = 5 + 2*pad, out = n-2;
  const x = step%out, y = Math.floor(step/out);
  const covers = i => i%out<=pad && Math.floor(i/out)<=pad;
  const hits = Array.from({length:Math.min(step+1,out*out)},(_,i)=>covers(i)).filter(Boolean).length;
  const done = step===out*out;
  const active = step>=0 && !done;
  const corner = active && covers(step);
  let s = start(416);
  s += text(172,41,n+" × "+n)+text(598,41,out+" × "+out,mint);
  s += grid(n,(c,r)=>{
    const a=67+(c-pad)*42,b=105+(r-pad)*42;
    const v=values[r-pad]?.[c-pad], edge=v===undefined;
    const mark=c===pad && r===pad;
    const inside=active && c>=x && c<x+3 && r>=y && r<y+3;
    const color=mark?gold:inside?"#355a75":edge?"#111b27":"#223142";
    return `<g opacity="${edge?borderOpacity:1}">`+box(a,b,42,color)
      +text(a+21,b+30,v??"0",mark?"#101820":edge?"#a7c9ec":white,25)+"</g>";
  });
  s+=box(67,105,210,"none","#94acc4",2);
  if(active) s+=box(67+(x-pad)*42,105+(y-pad)*42,126,"none",corner?gold:"#bcddff",4);
  s+=text(395,114,"Padding "+pad,white,23);
  s+=text(395,185,"3 × 3","#bcddff",26)+arrow(359,208);
  s+=grid(out,(c,r,i)=>{
    const filled=i<=step, now=active && i===step;
    const a=598+(c-out/2)*42, b=210+(r-out/2)*42;
    return box(a,b,42,now?mint:filled?"#18524d":"#111b27",filled?mint:"#536577")
      + (filled && covers(i) ? `<circle cx="${a+21}" cy="${b+21}" r="7" fill="${gold}" stroke="#5f4717" stroke-width="1.5"/>`:"");
  });
  s+=text(395,287,"Corner",gold,23);
  s+=text(395,332,pad && done ? "1× → 4×" : hits+"×",gold,31);
  return s+"</svg>";
}
const render = (...args) => sharp(Buffer.from(paddingFrame(...args)),{density:144});
await render(1,25).webp({lossless:true}).toFile(dir+"/zero-padding.webp");
const steps = [];
async function hold(pad,step,ticks,opacity) {
  const image = await render(pad,step,opacity).png().toBuffer();
  for(let i=0;i<ticks;i++) steps.push(image);
}
for(let pad=0;pad<=1;pad++) {
  const out=3+2*pad;
  if(pad) for(let i=1;i<=6;i++) await hold(1,-1,1,i/6);
  for(let i=0;i<out*out;i++) {
    const covers=i%out<=pad && Math.floor(i/out)<=pad;
    await hold(pad,i,covers ? (pad?8:12) : 3);
  }
  await hold(pad,out*out,pad?24:12);
}
execFileSync("ffmpeg",["-loglevel","error","-y","-framerate","10","-f","image2pipe","-i","pipe:0",
  "-r","30","-c:v","libx264","-pix_fmt","yuv420p","-crf","16","-movflags","+faststart",dir+"/zero-padding.mp4"],
  {input:Buffer.concat(steps)});
