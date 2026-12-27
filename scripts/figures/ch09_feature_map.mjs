// node scripts/figures/ch09_feature_map.mjs (sharp, ffmpeg, DejaVu Sans)
import sharp from "sharp";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cat, dir } from "./ch09_cat.mjs";

const stem = dir + "/feature-scan";
const source = await sharp(cat).greyscale().resize(144,144).raw().toBuffer();
// Same valid convolution and magnitude scale as the vertical edge example.
const map = Buffer.alloc(142*142);
for (let i=0; i<map.length; i++) {
  const p = Math.floor(i/142)*144 + i%142;
  let response = 0;
  for (const j of [p,p+144,p+288]) response += source[j+2]-source[j];
  map[i] = Math.round(Math.abs(response)/3);
}
const enlarge = (data,n) => sharp(data,{raw:{width:n,height:n,channels:1}})
  .resize(n*4,n*4,{kernel:"nearest"}).png().toBuffer();
const width=1600, height=760;
const svg = body => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="760" viewBox="0 0 800 380">${body}</svg>`);
const labels = svg(`
  <g font-family="DejaVu Sans" font-size="20" text-anchor="middle" fill="#1d2935">
    <text x="166" y="34">Input</text>
    <text x="401" y="126" fill="#17623d">Filter</text>
    <text x="634" y="34">Feature map</text>
  </g>
  <g stroke="#198453" stroke-width="2" fill="none">
    <path d="M317 198H350 M343 192l7 6-7 6 M452 198H485 M478 192l7 6-7 6"/>
    <rect x="359" y="156" width="84" height="84" fill="#858585"/>
    <path d="M359 156h28v84h-28Z" fill="#111"/>
    <path d="M415 156h28v84h-28Z" fill="white"/>
    <path d="M359 184h84 M359 212h84"/>
  </g>`);
const frame = await sharp({create:{width,height,channels:3,background:"white"}})
  .composite([{input:await enlarge(source,144),left:44,top:108},
    {input:await enlarge(map,142),left:984,top:112},{input:labels}])
  .removeAlpha().png().toBuffer();
await sharp(frame).webp({quality:95}).toFile(stem+".webp");
const ff = spawn("ffmpeg",["-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgb24",
  "-s","1600x760","-r","60","-i","-","-c:v","libx264","-crf","15","-pix_fmt","yuv420p",
  "-movflags","+faststart",stem+".mp4"],{stdio:["pipe","inherit","inherit"]});
const done = once(ff,"close");
const pixels = await sharp(frame).removeAlpha().raw().toBuffer();
const scanning = Buffer.from(pixels);
// While the filter is on the photo, replace the central diagram with an arrow.
for (let y=210;y<500;y++) scanning.fill(255,3*(y*width+625),3*(y*width+980));
const arrow = svg('<path d="M342 198H460l-12 -12m12 12-12 12" fill="none" stroke="#198453" stroke-width="3"/>');
const background = await sharp(scanning,{raw:{width,height,channels:3}})
  .composite([{input:arrow}]).removeAlpha().raw().toBuffer();
const ease = t => t*t*(3-2*t);
const mix = (a,b,t) => Math.round(a+(b-a)*t);
async function render(base, rows, end=rows, cols=0, cursor=null) {
  const image=Buffer.from(base);
  for(let y=rows*4;y<568;y++) {
    const offset=3*((112+y)*width+984);
    image.fill(0,offset+(y<end*4 ? 12*cols : 0),offset+568*3);
    if(y<end*4 && cols<142) image.set([0,238,152,0,238,152,0,238,152,0,238,152],offset+12*cols);
  }
  if(cursor) {
    const [x,y,size]=cursor;
    for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
      const p=3*((y+j)*width+x+i);
      const edge=Math.min(i,j,size-1-i,size-1-j);
      const grid=[i,j].some(k=>Math.abs(k-size/3)<1.5 || Math.abs(k-2*size/3)<1.5);
      const value=[17,133,255][Math.floor(i*3/size)];
      image.set(edge<2 ? [255,255,255] : edge<5 || grid ? [0,183,106] : [value,value,value],p);
    }
  }
  if(!ff.stdin.write(image)) await once(ff.stdin,"drain");
}
for(let i=0;i<18;i++) await render(pixels,0);
for(let i=0;i<=33;i++) {
  const t=ease(i/33);
  await render(background,0,0,0,[mix(718,44,t),mix(312,108,t),mix(168,52,t)]);
}
// Group output rows for playback only. The visible grid is a magnified cursor.
for(let row=0;row<142;row+=12) {
  const end=Math.min(row+12,142);
  const frames=row===0 ? 44 : 22;
  for(let i=0;i<=frames;i++) {
    const t=i/frames;
    await render(background,row,end,Math.round(142*t),[mix(44,568,t),Math.min(632,108+4*row),52]);
  }
}
for(let i=0;i<45;i++) await render(pixels,142);
ff.stdin.end();
if ((await done)[0]!==0) throw Error("Video encoding failed");
