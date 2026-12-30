import { createHash } from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  copyFileSync,
} from "node:fs";
const root = "public/models/minilm/";
mkdirSync(root + "onnx", { recursive: true });
for (const ext of ["wasm", "mjs"]) {
  const name = "ort-wasm-simd-threaded.jsep." + ext;
  copyFileSync(
    "node_modules/onnxruntime-web/dist/" + name,
    "public/models/" + name,
  );
}
const files = {
  "config.json":
    "7135149F7CFFA1A573466C6E4D8423ED73B62FD2332C575BF738A0D033F70DF7",
  "tokenizer_config.json":
    "9261E7D79B44C8195C1CADA2B453E55B00AEB81E907A6664974B4D7776172AB3",
  "tokenizer.json":
    "DA0E79933B9ED51798A3AE27893D3C5FA4A201126CEF75586296DF9B4D2C62A0",
  "onnx/model_quantized.onnx":
    "AFDB6F1A0E45B715D0BB9B11772F032C399BABD23BFC31FED1C170AFC848BDB1",
};
for (const [name, hash] of Object.entries(files)) {
  const target = root + name;
  const data = existsSync(target)
    ? readFileSync(target)
    : Buffer.from(
        await (
          await fetch(
            "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/" +
              name,
            { signal: AbortSignal.timeout(90000) },
          )
        ).arrayBuffer(),
      );
  if (createHash("sha256").update(data).digest("hex").toUpperCase() !== hash)
    throw Error("Cannot verify model file " + name);
  if (!existsSync(target)) writeFileSync(target, data);
}
