// The browser copy of the nanoGPT model must agree with PyTorch on the reference prompt that
// scripts/demo-data/nanogpt_export.py wrote into the manifest, and the tokenizer ports must
// behave as data/tokenizer.py does.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { generate, Model, WordRunFilter, type Manifest } from '../src/scripts/demos/nanogpt-model';
import { detokenize, tokenizeNew, tokenizeOld } from '../src/scripts/demos/nanogpt-text';

const file = (name: string) => readFileSync(new URL(`../public/demos/${name}`, import.meta.url));
const manifest = JSON.parse(file('nanogpt-model.json').toString()) as Manifest;
const vocab = (JSON.parse(file('nanogpt-vocab.json').toString()) as { new: { words: string[] } }).new.words;
const samples = JSON.parse(file('nanogpt-samples.json').toString()) as { samples: { text?: string }[] };
const buffer = (name: string) => {
  const bytes = file(name);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

test.describe('nanoGPT in the browser', () => {
  const model = new Model(manifest, buffer('nanogpt-model.bin'));
  const filter = new WordRunFilter(new Uint8Array(buffer('nanogpt-ngrams.bin')), manifest.bloom.bits, manifest.bloom.k, manifest.bloom.ngram);

  test('the forward pass matches PyTorch on the reference prompt', () => {
    model.reset();
    let logits: Float32Array | undefined;
    for (const [index, id] of manifest.check.ids.entries()) logits = model.step(id, index === manifest.check.ids.length - 1);
    const order = Array.from(logits!.keys()).sort((a, b) => logits![b]! - logits![a]!);
    expect(order.slice(0, 5)).toEqual(manifest.check.top);
    manifest.check.top.forEach((id, index) => expect(Math.abs(logits![id]! - manifest.check.logits[index]!)).toBeLessThan(0.01));
  });

  test('generation stops at a speaker tag, never emits <UNK>, and stays within the limit', () => {
    const stop = new Set(manifest.speakers.map((speaker) => vocab.indexOf(speaker)));
    let state = 7;
    const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    const sampling = { temperature: 0.8, topK: 50, topP: 0.92, repetitionPenalty: 1.15, maxTokens: 80 };
    const result = generate(model, manifest.check.ids, vocab, stop, sampling, filter, random);
    expect(result.tokens.length).toBeGreaterThan(0);
    expect(result.tokens.length).toBeLessThanOrEqual(80);
    expect(result.tokens).not.toContain(0);
    for (const id of result.tokens) expect(stop.has(id)).toBe(false);
  });

  test('no published sample contains a run of 8 words from the transcripts', () => {
    const n = manifest.bloom.ngram;
    for (const sample of samples.samples) {
      const words = tokenizeNew(sample.text ?? '').filter((token) => /^[a-z0-9]/.test(token));
      for (let i = 0; i + n <= words.length; i++) expect(filter.has(words.slice(i, i + n))).toBe(false);
    }
  });

  test('tokenizer ports', () => {
    expect(tokenizeOld('Is it  in jello again, Dwight?')).toEqual(['Is', 'it', 'in', 'jello', 'again,', 'Dwight?']);
    expect(tokenizeNew("<JIM> Don't touch my well-made desk... OK?")).toEqual(['<JIM>', "don't", 'touch', 'my', 'well-made', 'desk', '...', 'ok', '?']);
    expect(tokenizeNew('“Hi” she said’s')).toEqual(['"', 'hi', '"', "she", "said's"]);
    expect(detokenize(['oh', ',', 'no', '.', "i'm", 'sure', 'jim', 'did', 'it', '!'], { jim: 'Jim' })).toBe("Oh, no. I'm sure Jim did it!");
  });
});
