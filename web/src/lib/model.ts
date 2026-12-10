// model.ts - runs the trained GunungAI model (model.onnx) in the browser.
//
// The model is the calibrated LightGBM from ml/train.py, exported by
// ml/export_onnx.py. Input: one row of 18 seismic features per recording
// (float32, in the order of features.json). Output: "probabilities" [rows, 2];
// column 1 = calibrated probability that an eruption is imminent.
import * as ort from "onnxruntime-web/wasm";

// The WebAssembly runtime (.wasm) is bundled by Vite next to the code, so no
// path setting is needed.
// GitHub Pages can't enable multi-threading (no cross-origin isolation), and
// one thread is plenty for a 1 MB tree model.
ort.env.wasm.numThreads = 1;

export interface FeatureInfo {
  index: number;
  name: string;
  description: string;
  unit: string;
  median: number; // "normal" level: median of not-imminent training recordings
  p5: number;
  p95: number;
}

export interface ModelInfo {
  model_file: string;
  input_name: string;
  output_name: string;
  threshold: number;
  imminent_definition: string;
  features: FeatureInfo[];
}

const base = import.meta.env.BASE_URL;
let loading: Promise<{ session: ort.InferenceSession; info: ModelInfo }> | null = null;

/** Load model.onnx and features.json once; later calls reuse the same session. */
export function loadModel() {
  loading ??= (async () => {
    const info: ModelInfo = await (await fetch(`${base}model/features.json`)).json();
    const session = await ort.InferenceSession.create(`${base}model/${info.model_file}`, {
      executionProviders: ["wasm"],
    });
    return { session, info };
  })();
  return loading;
}

/** Probability of "imminent" for each row of features. */
export async function predict(rows: number[][]): Promise<Float32Array> {
  const { session, info } = await loadModel();
  const n = rows.length;
  const width = info.features.length;
  const data = new Float32Array(n * width);
  rows.forEach((row, i) => data.set(row, i * width));
  const input = new ort.Tensor("float32", data, [n, width]);
  const out = await session.run({ [info.input_name]: input });
  const probs = out[info.output_name].data as Float32Array; // [n, 2], row-major
  const result = new Float32Array(n);
  for (let i = 0; i < n; i++) result[i] = probs[i * 2 + 1];
  return result;
}

export interface Contribution {
  feature: FeatureInfo;
  value: number;
  /** How much the probability drops if this feature is set back to normal. */
  effect: number;
}

/**
 * "Why" panel: re-run the model once per feature with that feature set to its
 * normal median (18 tiny inferences, done as one batch). The features whose
 * reset changes the probability most are the ones driving it right now.
 */
export async function explain(row: number[]): Promise<{ probability: number; parts: Contribution[] }> {
  const { info } = await loadModel();
  const rows = [row, ...info.features.map((f) => row.map((v, j) => (j === f.index ? f.median : v)))];
  const p = await predict(rows);
  const parts = info.features.map((f) => ({ feature: f, value: row[f.index], effect: p[0] - p[f.index + 1] }));
  parts.sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
  return { probability: p[0], parts };
}
