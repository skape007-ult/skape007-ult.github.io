// The v3 model of nanogpt-experiments (models/transformer_v2.py) run from its 8-bit weights:
// a decoder-only transformer with pre-LayerNorm blocks, no biases and tied input/output embeddings.
// Keys and values are cached, so each new token costs one pass through the layers.
import { isWord } from './nanogpt-text';

export interface TensorInfo {
  name: string;
  shape: number[];
  kind: 'i8' | 'f32';
  offset: number;
  scales?: number;
}
export interface Manifest {
  config: { blockSize: number; vocabSize: number; nLayer: number; nHead: number; nEmbd: number };
  bytes: number;
  tensors: TensorInfo[];
  speakers: string[];
  casing: Record<string, string>;
  bloom: { bits: number; k: number; ngram: number };
  check: { ids: number[]; top: number[]; logits: number[] };
}

/** A weight matrix stored as int8 rows with one float scale per row. */
interface Matrix {
  q: Int8Array;
  scale: Float32Array;
  rows: number;
  cols: number;
}

function matvec(m: Matrix, x: Float32Array, out: Float32Array) {
  const { q, scale, rows, cols } = m;
  const tail = cols - (cols % 4);
  for (let r = 0, base = 0; r < rows; r++, base += cols) {
    let a = 0;
    let b = 0;
    let c = 0;
    let d = 0;
    let i = 0;
    for (; i < tail; i += 4) {
      a += q[base + i]! * x[i]!;
      b += q[base + i + 1]! * x[i + 1]!;
      c += q[base + i + 2]! * x[i + 2]!;
      d += q[base + i + 3]! * x[i + 3]!;
    }
    for (; i < cols; i++) a += q[base + i]! * x[i]!;
    out[r] = (a + b + c + d) * scale[r]!;
  }
}

function layerNorm(x: Float32Array, weight: Float32Array, out: Float32Array) {
  const n = x.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += x[i]!;
  mean /= n;
  let variance = 0;
  for (let i = 0; i < n; i++) variance += (x[i]! - mean) ** 2;
  const inv = 1 / Math.sqrt(variance / n + 1e-5);
  for (let i = 0; i < n; i++) out[i] = (x[i]! - mean) * inv * weight[i]!;
}

// erf by Abramowitz and Stegun 7.1.26 (error below 1.5e-7), for the exact GELU PyTorch uses.
function gelu(x: number) {
  const z = Math.abs(x) * Math.SQRT1_2;
  const t = 1 / (1 + 0.3275911 * z);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return 0.5 * x * (1 + (x < 0 ? -erf : erf));
}

interface Layer {
  ln1: Float32Array;
  attn: Matrix;
  proj: Matrix;
  ln2: Float32Array;
  fc: Matrix;
  out: Matrix;
  keys: Float32Array;
  values: Float32Array;
}

export class Model {
  readonly config: Manifest['config'];
  private wte: Matrix;
  private wpe: Matrix;
  private lnF: Float32Array;
  private layers: Layer[] = [];
  private position = 0;
  private x: Float32Array;
  private h: Float32Array;
  private qkv: Float32Array;
  private mixed: Float32Array;
  private delta: Float32Array;
  private hidden: Float32Array;
  private scores: Float32Array;

  constructor(manifest: Manifest, weights: ArrayBuffer) {
    const { config } = manifest;
    this.config = config;
    const byName = new Map(manifest.tensors.map((tensor) => [tensor.name, tensor]));
    const find = (name: string) => {
      const tensor = byName.get(name);
      if (!tensor) throw new Error(`missing tensor ${name}`);
      return tensor;
    };
    const matrix = (name: string): Matrix => {
      const tensor = find(name);
      const [rows, cols] = tensor.shape as [number, number];
      return {
        q: new Int8Array(weights, tensor.offset, rows * cols),
        scale: new Float32Array(weights.slice(tensor.scales!, tensor.scales! + rows * 4)),
        rows,
        cols,
      };
    };
    const vector = (name: string) => {
      const tensor = find(name);
      return new Float32Array(weights.slice(tensor.offset, tensor.offset + tensor.shape[0]! * 4));
    };
    const C = config.nEmbd;
    this.wte = matrix('transformer.wte.weight');
    this.wpe = matrix('transformer.wpe.weight');
    this.lnF = vector('transformer.ln_f.weight');
    for (let i = 0; i < config.nLayer; i++) {
      const p = `transformer.h.${i}.`;
      this.layers.push({
        ln1: vector(`${p}ln1.weight`),
        attn: matrix(`${p}sa.c_attn.weight`),
        proj: matrix(`${p}sa.c_proj.weight`),
        ln2: vector(`${p}ln2.weight`),
        fc: matrix(`${p}ffwd.net.0.weight`),
        out: matrix(`${p}ffwd.net.2.weight`),
        keys: new Float32Array(config.blockSize * C),
        values: new Float32Array(config.blockSize * C),
      });
    }
    this.x = new Float32Array(C);
    this.h = new Float32Array(C);
    this.qkv = new Float32Array(3 * C);
    this.mixed = new Float32Array(C);
    this.delta = new Float32Array(C);
    this.hidden = new Float32Array(4 * C);
    this.scores = new Float32Array(config.blockSize);
  }

  /** Forget the context. */
  reset() {
    this.position = 0;
  }

  /** Feed one token. Returns the logits for the next token when `wantLogits` is set. */
  step(token: number, wantLogits: boolean): Float32Array | undefined {
    const { nEmbd: C, nHead, blockSize, vocabSize } = this.config;
    const t = this.position;
    if (t >= blockSize) throw new Error('context is full');
    const { x, h, qkv, mixed, delta, hidden, scores } = this;
    const headSize = C / nHead;
    const norm = 1 / Math.sqrt(headSize);
    const tokenScale = this.wte.scale[token]!;
    const positionScale = this.wpe.scale[t]!;
    for (let i = 0; i < C; i++) x[i] = this.wte.q[token * C + i]! * tokenScale + this.wpe.q[t * C + i]! * positionScale;

    for (const layer of this.layers) {
      layerNorm(x, layer.ln1, h);
      matvec(layer.attn, h, qkv);
      layer.keys.set(qkv.subarray(C, 2 * C), t * C);
      layer.values.set(qkv.subarray(2 * C), t * C);
      for (let head = 0; head < nHead; head++) {
        const offset = head * headSize;
        let max = -Infinity;
        for (let p = 0; p <= t; p++) {
          let dot = 0;
          const key = p * C + offset;
          for (let i = 0; i < headSize; i++) dot += qkv[offset + i]! * layer.keys[key + i]!;
          scores[p] = dot * norm;
          if (scores[p]! > max) max = scores[p]!;
        }
        let total = 0;
        for (let p = 0; p <= t; p++) {
          scores[p] = Math.exp(scores[p]! - max);
          total += scores[p]!;
        }
        for (let i = 0; i < headSize; i++) mixed[offset + i] = 0;
        for (let p = 0; p <= t; p++) {
          const weight = scores[p]! / total;
          const value = p * C + offset;
          for (let i = 0; i < headSize; i++) mixed[offset + i]! += weight * layer.values[value + i]!;
        }
      }
      matvec(layer.proj, mixed, delta);
      for (let i = 0; i < C; i++) x[i]! += delta[i]!;

      layerNorm(x, layer.ln2, h);
      matvec(layer.fc, h, hidden);
      for (let i = 0; i < hidden.length; i++) hidden[i] = gelu(hidden[i]!);
      matvec(layer.out, hidden, delta);
      for (let i = 0; i < C; i++) x[i]! += delta[i]!;
    }
    this.position = t + 1;
    if (!wantLogits) return undefined;
    layerNorm(x, this.lnF, h);
    const logits = new Float32Array(vocabSize);
    matvec(this.wte, h, logits);
    return logits;
  }
}

/** Membership test for runs of words from the training transcript (see nanogpt_export.py). */
export class WordRunFilter {
  constructor(
    private bitmap: Uint8Array,
    private bits: number,
    private k: number,
    readonly length: number,
  ) {}

  private static hash(text: string, seed: number) {
    let h = seed >>> 0;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
    return h;
  }

  /** True when these words, in this order, are (almost certainly) a run in the transcript. */
  has(words: string[]) {
    const text = words.join(' ');
    const h1 = WordRunFilter.hash(text, 2166136261);
    const h2 = (WordRunFilter.hash(text, 0x9747b28c) | 1) >>> 0;
    for (let i = 0; i < this.k; i++) {
      const position = (h1 + i * h2) % this.bits;
      if (!(this.bitmap[position >>> 3]! & (1 << (position & 7)))) return false;
    }
    return true;
  }
}

export interface Sampling {
  temperature: number;
  topK: number;
  topP: number;
  repetitionPenalty: number;
  maxTokens: number;
}
export interface Generated {
  tokens: number[];
  /** Candidate words refused because they would have completed a run copied from the transcript. */
  blocked: number;
}

/**
 * `generate()` of transformer_v2.py with the settings generate.py uses: <UNK> banned, a penalty on
 * tokens already produced, temperature, top-k, then top-p, and a stop at the next speaker tag.
 */
export function generate(
  model: Model,
  prompt: number[],
  vocab: string[],
  stop: Set<number>,
  sampling: Sampling,
  filter: WordRunFilter | undefined,
  random: () => number,
  onToken?: (tokens: number[]) => void,
): Generated {
  model.reset();
  let logits: Float32Array | undefined;
  for (let i = 0; i < prompt.length; i++) logits = model.step(prompt[i]!, i === prompt.length - 1);
  const produced: number[] = [];
  const words: string[] = [];
  let blocked = 0;
  const room = model.config.blockSize - prompt.length;

  for (let n = 0; n < Math.min(sampling.maxTokens, room) && logits; n++) {
    logits[0] = -Infinity;
    for (const seen of new Set(produced)) logits[seen] = logits[seen]! > 0 ? logits[seen]! / sampling.repetitionPenalty : logits[seen]! * sampling.repetitionPenalty;
    const order = Array.from(logits.keys())
      .sort((a, b) => logits![b]! - logits![a]!)
      .slice(0, sampling.topK);
    const top = logits[order[0]!]! / sampling.temperature;
    let probs = order.map((id) => Math.exp(logits![id]! / sampling.temperature - top));
    let total = probs.reduce((sum, p) => sum + p, 0);
    // Nucleus: drop a token once the probability before it already exceeds top-p.
    let before = 0;
    probs = probs.map((p) => {
      const keep = before <= sampling.topP * total;
      before += p;
      return keep ? p : 0;
    });

    let choice = -1;
    for (;;) {
      total = probs.reduce((sum, p) => sum + p, 0);
      if (total <= 0) break;
      let r = random() * total;
      let index = 0;
      while (index < probs.length - 1 && (r -= probs[index]!) >= 0) index++;
      const word = vocab[order[index]!]!;
      if (filter && isWord(word) && words.length >= filter.length - 1 && filter.has([...words.slice(-(filter.length - 1)), word])) {
        probs[index] = 0;
        blocked++;
        continue;
      }
      choice = order[index]!;
      break;
    }
    if (choice < 0 || stop.has(choice)) break;
    produced.push(choice);
    if (isWord(vocab[choice]!)) words.push(vocab[choice]!);
    onToken?.(produced);
    if (n + 1 < Math.min(sampling.maxTokens, room)) logits = model.step(choice, true);
  }
  return { tokens: produced, blocked };
}
