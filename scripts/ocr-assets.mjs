import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
const dir = "public/ocr";
mkdirSync(dir, { recursive: true });
const copy = (path, name) =>
  copyFileSync("node_modules/" + path, dir + "/" + name);
copy("tesseract.js/dist/worker.min.js", "worker.min.js");
copy(
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "eng.traineddata.gz",
);
for (const file of readdirSync("node_modules/tesseract.js-core")) {
  if (file.endsWith("-lstm.wasm.js")) copy("tesseract.js-core/" + file, file);
}
