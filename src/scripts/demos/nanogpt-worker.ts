// Runs the model off the main thread. Nothing here is fetched until the visitor asks for the model.
import { generate, Model, WordRunFilter, type Manifest, type Sampling } from './nanogpt-model';
import { detokenize, tokenizeNew } from './nanogpt-text';

export type Request =
  | { type: 'load' }
  | { type: 'generate'; you: string; character: string; message: string; temperature: number };
export type Reply =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready'; speakers: string[] }
  | { type: 'text'; text: string }
  | { type: 'done'; text: string; tokens: number; ms: number; blocked: number; unknown: string[]; cut: boolean }
  | { type: 'error'; message: string };

// generate.py defaults, from the repository's README.
const SAMPLING: Omit<Sampling, 'temperature'> = { topK: 50, topP: 0.92, repetitionPenalty: 1.15, maxTokens: 80 };

let model: Model | undefined;
let manifest: Manifest;
let vocab: string[] = [];
let ids = new Map<string, number>();
let filter: WordRunFilter | undefined;
const post = (reply: Reply) => postMessage(reply);

async function fetchBytes(url: string, total: number, onChunk: (bytes: number) => void): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  if (!response.body) return response.arrayBuffer();
  const reader = response.body.getReader();
  const buffer = new Uint8Array(total);
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer.set(value, at);
    at += value.length;
    onChunk(value.length);
  }
  return buffer.buffer;
}

async function load() {
  manifest = (await (await fetch('/demos/nanogpt-model.json')).json()) as Manifest;
  const filterBytes = manifest.bloom.bits / 8;
  const total = manifest.bytes + filterBytes;
  let loaded = 0;
  const onChunk = (bytes: number) => post({ type: 'progress', loaded: (loaded += bytes), total });
  const [weights, runs, words] = await Promise.all([
    fetchBytes('/demos/nanogpt-model.bin', manifest.bytes, onChunk),
    fetchBytes('/demos/nanogpt-ngrams.bin', filterBytes, onChunk),
    fetch('/demos/nanogpt-vocab.json').then((response) => response.json() as Promise<{ new: { words: string[] } }>),
  ]);
  vocab = words.new.words;
  ids = new Map(vocab.map((word, index) => [word, index]));
  filter = new WordRunFilter(new Uint8Array(runs), manifest.bloom.bits, manifest.bloom.k, manifest.bloom.ngram);
  model = new Model(manifest, weights);
  post({ type: 'ready', speakers: manifest.speakers });
}

function reply(request: Extract<Request, { type: 'generate' }>) {
  if (!model) return;
  const started = performance.now();
  const room = model.config.blockSize - SAMPLING.maxTokens - 2;
  const all = tokenizeNew(request.message);
  const words = all.slice(0, room);
  const unknown = [...new Set(words.filter((word) => !ids.has(word)))];
  // As generate.py does: your speaker tag, your message, then the tag of the character who answers.
  const prompt = [ids.get(request.you)!, ...words.map((word) => ids.get(word) ?? 0), ids.get(request.character)!];
  const stop = new Set(manifest.speakers.map((speaker) => ids.get(speaker)!));
  const text = (tokens: number[]) => detokenize(tokens.map((id) => vocab[id]!), manifest.casing);
  const result = generate(model, prompt, vocab, stop, { ...SAMPLING, temperature: request.temperature }, filter, Math.random, (tokens) =>
    post({ type: 'text', text: text(tokens) }),
  );
  post({
    type: 'done',
    text: text(result.tokens),
    tokens: result.tokens.length,
    ms: performance.now() - started,
    blocked: result.blocked,
    unknown,
    cut: all.length > room,
  });
}

addEventListener('message', (event: MessageEvent<Request>) => {
  const request = event.data;
  const run = request.type === 'load' ? load() : Promise.resolve(reply(request));
  run.catch((error: unknown) => post({ type: 'error', message: error instanceof Error ? error.message : String(error) }));
});
