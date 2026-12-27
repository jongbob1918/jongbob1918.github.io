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
  "-s","1600x760","-r","30","-i","-","-c:v","libx264","-crf","15","-pix_fmt","yuv420p",
  "-movflags","+faststart",stem+".mp4"],{stdio:["pipe","inherit","inherit"]});
const done = once(ff,"close");
const pixels = await sharp(frame).removeAlpha().raw().toBuffer();
for (let row=0; row<142+45; row++) {
  const image = Buffer.from(pixels);
  // Advance by one output row per frame. Highlight the three input rows used.
  if (row<142) {
    for(let y=112+4*row;y<680;y++) image.fill(0,3*(y*width+984),3*(y*width+1552));
    for(const [x,y,w,h] of [[44,108+row*4,576,12],[984,112+row*4,568,4]]) {
      for(let j=0;j<h;j++) for(let k=0;k<w;k++) {
        const p=3*((y+j)*width+x+k);
        const alpha=j<2 || j>=h-2 ? 1 : 0.22;
        image[p]*=1-alpha;
        image[p+1]=image[p+1]*(1-alpha)+235*alpha;
        image[p+2]=image[p+2]*(1-alpha)+143*alpha;
      }
    }
  }
  if(!ff.stdin.write(image)) await once(ff.stdin,"drain");
}
ff.stdin.end();
if ((await done)[0]!==0) throw Error("Video encoding failed");
