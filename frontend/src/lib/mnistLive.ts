/**
 * Runs the two trained MNIST networks in the browser, using the weights that
 * `python -m app.benchmark.mnist` exports to public/benchmark/.
 *
 * The spiking network follows Norse's LIFCell / LICell feed-forward step exactly
 * (dt 1 ms, tau_mem 10 ms, tau_syn 5 ms, threshold 1, reset 0): the input
 * current jumps first, the voltage integrates the jumped current, the current
 * decays, and a neuron spikes when its voltage exceeds threshold.
 */

const E_AC_PJ = 0.9;
const E_MAC_PJ = 4.6;

interface Layer { name: string; shape: number[]; offset: number }
interface Manifest {
  hidden: number;
  timesteps: number;
  f_max_hz: number;
  dt_ms: number;
  count: number;
  labels: number[];
  ann_reference_accuracy: number;
  layers: Layer[];
}

export interface Model {
  manifest: Manifest;
  digits: Uint8Array;
  W: Record<string, Float32Array>;
}

let loading: Promise<Model> | null = null;

export function loadModel(): Promise<Model> {
  loading ??= (async () => {
    const [manifest, weights, digits] = await Promise.all([
      fetch("/benchmark/manifest.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error("Model files are missing.")))),
      fetch("/benchmark/weights.bin").then((r) => r.arrayBuffer()),
      fetch("/benchmark/digits.bin").then((r) => r.arrayBuffer()),
    ]);
    const all = new Float32Array(weights);
    const W: Record<string, Float32Array> = {};
    for (const l of (manifest as Manifest).layers) W[l.name] = all.subarray(l.offset, l.offset + l.shape.reduce((a, b) => a * b, 1));
    return { manifest, digits: new Uint8Array(digits), W };
  })();
  loading.catch(() => (loading = null));
  return loading;
}

export function digit(model: Model, index: number): Float32Array {
  const px = model.digits.subarray(index * 784, index * 784 + 784);
  return Float32Array.from(px, (v) => v / 255);
}

/** Small seeded generator so a run can be repeated exactly. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const argmax = (a: ArrayLike<number>) => {
  let best = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[best]) best = i;
  return best;
};

export function annPredict(model: Model, x: Float32Array) {
  const H = model.manifest.hidden;
  const w1 = model.W["ann.fc1.weight"], b1 = model.W["ann.fc1.bias"], w2 = model.W["ann.fc2.weight"], b2 = model.W["ann.fc2.bias"];
  const h = new Float32Array(H);
  let activeHidden = 0;
  for (let j = 0; j < H; j++) {
    let s = b1[j];
    const row = j * 784;
    for (let i = 0; i < 784; i++) s += w1[row + i] * x[i];
    h[j] = s > 0 ? s : 0;
    if (h[j] > 0) activeHidden++;
  }
  const out = new Float32Array(10);
  for (let k = 0; k < 10; k++) {
    let s = b2[k];
    for (let j = 0; j < H; j++) s += w2[k * H + j] * h[j];
    out[k] = s;
  }
  let nonzeroIn = 0;
  for (let i = 0; i < 784; i++) if (x[i] > 0) nonzeroIn++;
  return { pred: argmax(out), denseMacs: 784 * H + H * 10, nonzeroMacs: nonzeroIn * H + activeHidden * 10 };
}

export interface SnnRun {
  pred: number;
  inputSpikes: number;
  hiddenSpikes: number;
  synops: number;
  input: { t: number[]; id: number[] };
  hiddenRaster: { t: number[]; id: number[] };
  outV: number[][];
}

export function snnPredict(model: Model, x: Float32Array, random: () => number, record = false): SnnRun {
  const { hidden: H, timesteps: T, f_max_hz, dt_ms } = model.manifest;
  const w1 = model.W["snn.fc1.weight"], b1 = model.W["snn.fc1.bias"], w2 = model.W["snn.fc2.weight"], b2 = model.W["snn.fc2.bias"];
  const dt = dt_ms / 1000;
  const aMem = dt * 100, aSyn = dt * 200; // 1/tau_mem = 100 /s, 1/tau_syn = 200 /s (Norse defaults)
  const v1 = new Float32Array(H), i1 = new Float32Array(H), v2 = new Float32Array(10), i2 = new Float32Array(10);
  const best = new Float32Array(10).fill(-Infinity);
  const fired: number[] = [];
  const on: number[] = [];
  const outV: number[][] = record ? Array.from({ length: 10 }, () => []) : [];
  const input = { t: [] as number[], id: [] as number[] }, hiddenRaster = { t: [] as number[], id: [] as number[] };
  let inputSpikes = 0, hiddenSpikes = 0;

  for (let t = 0; t < T; t++) {
    on.length = 0;
    for (let i = 0; i < 784; i++) if (random() < Math.min(1, x[i] * f_max_hz * dt)) on.push(i);
    inputSpikes += on.length;
    if (record) for (const i of on) { input.t.push(t); input.id.push(i); }
    fired.length = 0;
    for (let j = 0; j < H; j++) {
      let cur = b1[j];
      const row = j * 784;
      for (const i of on) cur += w1[row + i];
      const ij = i1[j] + cur;
      const vd = v1[j] + aMem * (ij - v1[j]);
      i1[j] = ij - aSyn * ij;
      if (vd > 1) { v1[j] = 0; fired.push(j); } else v1[j] = vd;
    }
    hiddenSpikes += fired.length;
    if (record) for (const j of fired) { hiddenRaster.t.push(t); hiddenRaster.id.push(j); }
    for (let k = 0; k < 10; k++) {
      let cur = b2[k];
      for (const j of fired) cur += w2[k * H + j];
      const ij = i2[k] + cur;
      v2[k] = v2[k] + aMem * (ij - v2[k]);
      i2[k] = ij - aSyn * ij;
      if (v2[k] > best[k]) best[k] = v2[k];
      if (record) outV[k].push(v2[k]);
    }
  }
  return { pred: argmax(best), inputSpikes, hiddenSpikes, synops: inputSpikes * H + hiddenSpikes * 10, input, hiddenRaster, outV };
}

export interface LiveResult {
  digits: number;
  annAccuracy: number;
  snnAccuracy: number;
  annMs: number;
  snnMs: number;
  inputSpikes: number;
  hiddenRateHz: number;
  synops: number;
  denseMacs: number;
  nonzeroMacs: number;
  energy: { annDense: number; annSkip: number; snnSynapses: number; snnFull: number };
}

/** Test both networks on the bundled digits, yielding to the page between batches. */
export async function evaluate(model: Model, count: number, onProgress: (done: number) => void, signal?: AbortSignal, seed = 1): Promise<LiveResult> {
  const { labels, hidden: H, timesteps: T, dt_ms } = model.manifest;
  const random = rng(seed);
  let annOk = 0, snnOk = 0, annMs = 0, snnMs = 0, inputSpikes = 0, hiddenSpikes = 0, synops = 0, dense = 0, nonzero = 0;
  for (let i = 0; i < count; i++) {
    if (signal?.aborted) throw new DOMException("Stopped", "AbortError");
    const x = digit(model, i);
    let t0 = performance.now();
    const a = annPredict(model, x);
    annMs += performance.now() - t0;
    t0 = performance.now();
    const s = snnPredict(model, x, random);
    snnMs += performance.now() - t0;
    annOk += +(a.pred === labels[i]);
    snnOk += +(s.pred === labels[i]);
    inputSpikes += s.inputSpikes;
    hiddenSpikes += s.hiddenSpikes;
    synops += s.synops;
    dense += a.denseMacs;
    nonzero += a.nonzeroMacs;
    if (i % 25 === 24) {
      onProgress(i + 1);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  onProgress(count);
  const updateMacs = 2 * (H + 10) * T;
  return {
    digits: count,
    annAccuracy: annOk / count,
    snnAccuracy: snnOk / count,
    annMs: annMs / count,
    snnMs: snnMs / count,
    inputSpikes: inputSpikes / count,
    hiddenRateHz: hiddenSpikes / count / H / ((T * dt_ms) / 1000),
    synops: synops / count,
    denseMacs: dense / count,
    nonzeroMacs: nonzero / count,
    energy: {
      annDense: (dense / count) * E_MAC_PJ / 1000,
      annSkip: (nonzero / count) * E_MAC_PJ / 1000,
      snnSynapses: (synops / count) * E_AC_PJ / 1000,
      snnFull: ((synops / count) * E_AC_PJ + updateMacs * E_MAC_PJ) / 1000,
    },
  };
}
