// Reuse the first frame of mlp-input (photo by Erik-Jan Leusink, CC0).
import sharp from "sharp";
import { execFileSync } from "node:child_process";

export const dir = "site/public/images/notes/cnn";
const photo = execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-i",
  dir + "/mlp-input.mp4",
  "-vf",
  "crop=480:480:60:192",
  "-frames:v",
  "1",
  "-f",
  "image2pipe",
  "-vcodec",
  "png",
  "-",
]);
export const cat = await sharp(photo)
  .extract({ left: 1, top: 1, width: 478, height: 478 })
  .resize(576, 576)
  .png()
  .toBuffer();
export const small = await sharp(cat).greyscale().resize(24, 24).png().toBuffer();
export const pixels = await sharp(small)
  .resize(576, 576, { kernel: "nearest" })
  .png()
  .toBuffer();
