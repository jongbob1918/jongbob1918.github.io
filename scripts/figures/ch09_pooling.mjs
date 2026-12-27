// node scripts/figures/ch09_pooling.mjs (sharp, ffmpeg, DejaVu Sans)
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const stem = "site/public/images/notes/cnn/max-pooling-scan";
const input = [
  1, 2, 3, 0, 1,
  0, 1, 1, 1, 2,
  1, 2, 2, 1, 3,
  2, 0, 1, 3, 1,
  3, 1, 0, 2, 2,
];
const pools = [0,2,10,12].map(start => {
  const ids = [0,1,5,6].map(d => start+d);
  return {ids, max:Math.max(...ids.map(i=>input[i]))};
});
const green="#12653e", blue="#185baf", ink="#202c38";
const box = (x,y,w,fill,stroke,width=1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${w}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const text = (x,y,v,color=ink,bold=false,size=30) =>
  `<text x="${x}" y="${y+size*.34}" fill="${color}" font-size="${size}" font-weight="${bold?700:400}">${v}</text>`;
function frame(step, t=1) {
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1520" height="720" viewBox="0 0 760 360" font-family="DejaVu Sans" text-anchor="middle"><rect width="760" height="360" fill="white"/>';
  svg+=text(180,28,"5 × 5",ink,false,26)+text(610,28,"2 × 2",blue,false,26)
    +text(420,164,"max",ink,false,26)
    +'<path d="M354 193H486m-13 -13 13 13-13 13" fill="none" stroke="#202c38" stroke-width="3"/>';
  input.forEach((v,i)=>{
    const c=i%5, r=Math.floor(i/5), x=45+c*54,y=58+r*54;
    const group=pools.findIndex(p=>p.ids.includes(i));
    const skip=group<0, selected=!skip && group<=step && pools[group].max===v;
    svg+=box(x,y,54,skip?"#fafbfc":selected?"#b7e5c4":"#edf0f2",skip?"#d4dce4":"#87919b")
      +text(x+27,y+27,v,skip?"#96a2ae":selected?green:ink,selected);
  });
  pools.forEach(({max},j)=>{
    const c=j%2, r=Math.floor(j/2), x=538+c*72, y=121+r*72;
    const active=j===step, ready=j<step || (active && t===1);
    svg+=box(45+c*108,58+r*108,108,"none","#526577",2)
      +box(x,y,72,ready?"#c8e2ff":"#f5f8fc","#91accb");
    if(ready) svg+=text(x+36,y+36,max,blue,true,34);
  });
  if(step<4){
    const c=step%2,r=Math.floor(step/2), x=538+c*72,y=121+r*72;
    svg+=box(45+c*108,58+r*108,108,"none",green,4)+box(x,y,72,"none",blue,3);
    if(t>0 && t<1){
      const u=t*t*(3-2*t), a=(99+c*108)*(1-u)+(x+36)*u, b=(112+r*108)*(1-u)+(y+36)*u;
      svg+=box(a-23,b-23,46,"#c8e2ff",blue,2)+text(a,b,pools[step].max,blue,true);
    }
  }
  return sharp(Buffer.from(svg+"</svg>"));
}
await frame(4).webp({lossless:true}).toFile(stem+".webp");
const frames=[];
for(let i=0;i<4;i++){
  for(let j=0;j<=10;j++){
    const png=await frame(i,j/10).png().toBuffer();
    for(let k=0;k<(j===0?10:j===10?8:1);k++) frames.push(png);
  }
}
frames.push(...Array(32).fill(await frame(4).png().toBuffer()));
execFileSync("ffmpeg",["-y","-loglevel","error","-framerate","24","-f","image2pipe","-i","pipe:0",
  "-c:v","libx264","-pix_fmt","yuv420p","-crf","16","-movflags","+faststart",stem+".mp4"],
  {input:Buffer.concat(frames)});
