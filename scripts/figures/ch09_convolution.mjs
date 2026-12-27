// From the repository root: node scripts/figures/ch09_convolution.mjs
// Requires sharp, ffmpeg, DejaVu Sans.
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
import { cat, dir } from "./ch09_cat.mjs";

const cells = (n, fn) => Array.from({length: n*n}, (_, i) => fn(Math.floor(i/n), i%n, i));
const input = [
  1, 2, 3, 0, 1,
  0, 1, 1, 1, 2,
  1, 2, 2, 1, 3,
  2, 0, 1, 3, 1,
  3, 1, 0, 2, 2,
];
const horizontal = cells(3, (_, c) => [-1, 0, 1][c]);
const vertical = cells(3, r => [-1, 0, 1][r]);
const sum = numbers => numbers.reduce((a,b) => a+b, 0);
function convolve(kernel) {
  return cells(3, (row, col) => {
    const patch = cells(3, (r,c) => input[(row+r)*5 + col+c]);
    const products = patch.map((v,i) => v*kernel[i]);
    const sums = [0, 3, 6].map(i => sum(products.slice(i, i+3)));
    return {row, col, patch, sums, result: sum(sums)};
  });
}
const map = convolve(horizontal);
const ink = "#202c38", green = "#12653e", blue = "#185baf";
const num = n => String(n).replaceAll("-", "−");
const term = n => n < 0 ? "(" + num(n) + ")" : num(n);
const ease = t => t*t*(3-2*t);
const mix = (a,b,t) => a+(b-a)*t;
const text = (x,y,str,color=ink,size=24,bold=false) =>
  `<text x="${x}" y="${y+size*.34}" fill="${color}" font-size="${size}" font-weight="${bold?700:400}">${str}</text>`;
const dot = (x,y,r,color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
// Match the projection and cell pitch of filter-window.svg. Keep numerals upright.
const inputPlane = [12,108], filterPlane = [390,138], outputPlane = [629,138];
function point([x,y],r,c) { return [x+46*c, y+45*r-15*c]; }
function tile(plane,r,c,n,fill,stroke,width=1) {
  const [x,y] = point(plane,r,c);
  return `<path d="M${x} ${y}l${46*n} ${-15*n}v${45*n}l${-46*n} ${15*n}Z" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
}

function frame(index, phase, t=0, active=-1) {
  const {row,col,patch,sums,result} = map[index];
  const prior = map[Math.max(index-1,0)];
  const move = phase==="slide" ? ease(t) : 1;
  const top = mix(prior.row,row,move), left = mix(prior.col,col,move);
  const written = phase==="written";
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="960" viewBox="0 0 800 480" text-anchor="middle" font-family="DejaVu Sans, sans-serif"><rect width="800" height="480" fill="white"/>';
  s += cells(5,(r,c)=>tile(inputPlane,r,c,1,"#edf0f2","#87919b")).join("");
  s += tile(inputPlane,top,left,3,"#18633e20",green,2.5);
  if(active>=0) s += tile(inputPlane,row+active,col,1,"#bbeaca",green)
    +tile(inputPlane,row+active,col+1,1,"#bbeaca",green)
    +tile(inputPlane,row+active,col+2,1,"#bbeaca",green);
  s += cells(3,(r,c,i)=>{
    const focus = active===r || active<0;
    const out = i===index && phase!=="slide";
    return tile(filterPlane,r,c,1,focus?"#b5eaca":"#e4f6eb","#39875e")
      +tile(outputPlane,r,c,1,out ? (written?blue:"#dbecff") : i<index?"#e6f2ff":"#f5f8fc","#91accb");
  }).join("");
  s += tile(filterPlane,0,0,3,"none",green,2.5);
  if(phase!=="slide") s+=tile(outputPlane,row,col,1,"none",blue,2.5);
  // The same interpolation fraction on all nine links preserves the grid projection.
  const [first] = point(inputPlane,top+.5,left+.5);
  const [last] = point(filterPlane,.5,.5);
  const fraction = (270-first-13)/(last-18-first-13);
  const signs = [];
  s += cells(3,(r,c)=>{
    const [a,b]=point(inputPlane,top+r+.5,left+c+.5);
    const [x,y]=point(filterPlane,r+.5,c+.5);
    const on=active===r;
    const opacity=on?1:active<0 ? .82 : .2;
    const u=mix(a+13,x-18,fraction), v=mix(b,y,fraction);
    signs.push(`<g transform="translate(${u} ${v})"><rect x="-8" y="-6" width="16" height="12" fill="white"/>
      <path d="M-4 -4L4 4M-4 4L4 -4" stroke="#535b64" stroke-width="1.6" opacity="${opacity}"/></g>`);
    return `<path d="M${a+13} ${b}L${x-18} ${y}" stroke="${on?"#565d65":"#858c93"}" opacity="${opacity}" stroke-width="${on?1.7:1}" stroke-dasharray="4 5"/>`;
  }).join("");
  s += signs.join("");
  s += cells(5,(r,c,i)=>{
    const [x,y]=point(inputPlane,r+.5,c+.5);
    const on=r===row+active && active>=0 && c>=col && c<col+3;
    return text(x,y,input[i],on?green:ink,23,on);
  }).join("");
  s += cells(3,(r,c,i)=>{
    const [x,y]=point(filterPlane,r+.5,c+.5);
    const [u,v]=point(outputPlane,r+.5,c+.5);
    return text(x,y,num(horizontal[i]),green,22,active===r)
      +(i<index || (i===index && written) ? text(u,v,num(map[i].result),i===index?"white":blue,23,true):"");
  }).join("");
  s+=text(127,24,"Input (5 × 5)",ink,21)+text(459,54,"Filter (3 × 3)",green,21)
    +text(698,54,"Feature map",blue,21);
  s+='<path d="M544 183h58m-10 -9 10 9 -10 9" fill="none" stroke="#8295a7" stroke-width="2.5"/>';
  if(active>=0) {
    for(let r=0;r<=active;r++) {
      const y=342+r*48;
      const parts=patch.slice(3*r,3*r+3);
      const color=r===active?ink:"#71808d";
      for(let c=0;c<3;c++) {
        const x=167+153*c;
        s+=text(x,y,parts[c],color,27)+text(x+32,y,"×",color,25)
          +text(x+77,y,term(horizontal[3*r+c]),r===active?green:color,26);
        s+=text(x+125,y,c===2?"=":"+",color,26);
      }
      if(r<active || t>.46) s+=text(640,y,num(sums[r]),blue,29,true);
    }
  } else if(phase!=="slide") {
    const [x,y]=point(outputPlane,row+.5,col+.5);
    const p=phase==="fly"?ease(t):0;
    s+=text(369,378,`${num(sums[0])} + ${term(sums[1])} + ${term(sums[2])} =`,ink,32);
    s+=text(522,378,num(result),blue,32,true);
    if(phase==="fly") {
      const u=mix(522,x,p)+50*Math.sin(Math.PI*p), v=mix(378,y,p);
      s+=dot(u,v,23-5*p,blue)+text(u,v,num(result),"white",30-7*p,true);
    }
  }
  return sharp(Buffer.from(s+"</svg>"));
}

// Display the magnitude of each signed edge response on the same scale.
const size = 144;
const source = await sharp(cat).greyscale().resize(size, size).raw().toBuffer();
const diagonal = [-1,-1,0, -1,0,1, 0,1,1];
for (const [name, kernel, divisor] of [
  ["vertical", horizontal, 3], ["horizontal", vertical, 3],
  ["diagonal", diagonal, 3], ["blur", Array(9).fill(1), 9],
]) {
  const width = size - 2;
  const pixels = cells(width, (y, x) => {
    const response = sum(kernel.map((weight, i) =>
      weight * source[(y + Math.floor(i/3))*size + x + i%3]));
    return Math.round(Math.abs(response) / divisor);
  });
  await sharp(Buffer.from(pixels), {raw: {width, height: width, channels: 1}})
    .webp({lossless: true}).toFile(dir + "/filter-" + name + ".webp");
}

const output = dir + "/convolution";
await frame(0,"written").webp({lossless:true}).toFile(output+".webp");
const fps = 30;
const video = spawn("ffmpeg",[
  "-loglevel","error","-y","-f","rawvideo","-pixel_format","rgb24","-video_size","1600x960",
  "-framerate",String(fps),"-i","pipe:0",
  "-c:v","libx264","-threads","5","-crf","16","-pix_fmt","yuv420p","-movflags","+faststart",output+".mp4",
], {stdio:["pipe","ignore","inherit"]});
const exit = once(video,"close");
async function play(index, phase, seconds, active=-1) {
  const count = Math.round(fps*seconds);
  let rgb;
  for(let i=0;i<count;i++) {
    const t=i/(count-1);
    if(!rgb || phase==="slide" || phase==="fly" || (active>=0 && t<.55))
      rgb=await frame(index,phase,t,active).removeAlpha().raw().toBuffer();
    if(!video.stdin.write(rgb)) await once(video.stdin,"drain");
  }
}
for(let r=0;r<3;r++) await play(0,"pair",1.4,r);
for(let i=0;i<9;i++) {
  if(i) await play(i,"slide",i%3===0 ? .33 : .2);
  await play(i,"sum",i===0 ? 1.2 : i===1 ? .8 : .3);
  await play(i,"fly",i===0 ? .8 : .33);
  await play(i,"written",i===8 ? 1.6 : i===0 ? .6 : .13);
}
video.stdin.end();
if ((await exit)[0]) throw Error("ffmpeg failed");
