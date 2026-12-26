// Erik-Jan Leusink, CC0. Original crop from the first mlp-input animation.
// https://commons.wikimedia.org/wiki/File:Cat_resting_on_a_couch_(Unsplash).jpg
import sharp from "sharp";
import { fileURLToPath } from "node:url";

export const dir = "site/public/images/notes/cnn";
const photo = fileURLToPath(new URL("./photos/ch09_cat.png", import.meta.url));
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
