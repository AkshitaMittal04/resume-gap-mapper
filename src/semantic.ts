import { deservesReview } from "./relevance";
import { env, pipeline } from "@huggingface/transformers";
import { evidencePassages, excludedSkills } from "./engine.ts";
import { concepts } from "./insights";
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = "/models/";
env.useBrowserCache = true;
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.wasmPaths = location.origin + "/models/";
}
const load = () =>
  pipeline("feature-extraction", "minilm", { dtype: "q8", device: "wasm" });
let model: ReturnType<typeof load> | undefined;
export async function nearest(
  cv: string,
  names: string[],
  status: (s: string) => void,
  custom?: string[],
) {
  const claims = custom ? cv.split(/\n|(?<=[.?!])\s+/) : evidencePassages(cv);
  if (!custom) {
    const blocked = excludedSkills(cv, names, claims);
    names = names.filter((name) => !blocked.has(name));
  }
  const lines = [
    ...new Set(
      claims.map((t) => t.trim().slice(0, 240)).filter((x) => x.length >= 6),
    ),
  ].slice(0, 48);
  if (!lines.length || !names.length) return [];
  status("Loading MiniLM on this device…");
  const extract = await (model ??= load().catch((error) => {
    model = undefined;
    throw error;
  }));
  const queries =
    custom ||
    names.map(
      (n) =>
        n + " " + (Object.hasOwn(concepts, n) ? concepts[n] : "experience"),
    );
  const all = [...lines, ...queries],
    vectors: number[][] = [];
  for (let i = 0; i < all.length; i += 6) {
    status("Comparing passages · " + Math.floor((100 * i) / all.length) + "%");
    const result = await extract(all.slice(i, i + 6), {
      pooling: "mean",
      normalize: true,
    });
    vectors.push(...result.tolist());
    result.dispose();
  }
  return names
    .map((name, i) => {
      const vector = vectors[lines.length + i];
      const values = lines.map((_, j) =>
        vectors[j].reduce((sum, x, k) => sum + x * vector[k], 0),
      );
      const viable = values.filter(
        (value, j) => custom || deservesReview(name, lines[j], value),
      );
      const similarity = Math.max(...(viable.length ? viable : values));
      return { name, text: lines[values.indexOf(similarity)], similarity };
    })
    .sort((a, b) => b.similarity - a.similarity);
}
