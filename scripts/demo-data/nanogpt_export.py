"""Export the data behind the nanoGPT page from a local checkout of nanogpt-experiments.

Needs the checkout's own environment (PyTorch), its two checkpoints and the
transcript file, none of which are in the public repository:

    <repo>/.venv/bin/python scripts/demo-data/nanogpt_export.py --repo <repo> --out public/demos

Writes four files:

    nanogpt-vocab.json     the v2 and v3 vocabularies, copied from the checkpoints
    nanogpt-samples.json   replies sampled from the v3 model with fixed seeds
    nanogpt-model.json     manifest for the 8-bit copy of the v3 weights (+ casing table)
    nanogpt-model.bin      the 8-bit weights
    nanogpt-ngrams.bin     Bloom filter over every run of 8 words in the transcript

No transcript text is written. A sampled reply that repeats 8 or more
consecutive words of the transcript is dropped and only counted.
"""
import argparse
import hashlib
import json
import os
import struct
import sys

import numpy as np
import torch

parser = argparse.ArgumentParser()
parser.add_argument('--repo', required=True)
parser.add_argument('--out', required=True)
args = parser.parse_args()

sys.path.insert(0, args.repo)
from data.tokenizer import encode_v3, detokenize, tokenize, is_speaker_tag  # noqa: E402
from models.transformer_v2 import TransformerLM  # noqa: E402

COMMIT = os.popen(f'git -C "{args.repo}" rev-parse --short HEAD').read().strip()
SOURCE = f'nanogpt-experiments@{COMMIT}'
NGRAM = 8

v3 = torch.load(os.path.join(args.repo, 'trained_weights/best_model_v3.pt'),
                map_location='cpu', weights_only=False)
v2 = torch.load(os.path.join(args.repo, 'trained_weights/best_model_v2.pt'),
                map_location='cpu', weights_only=False)

tok = v3['tokenizer']
itos = tok['vocab']
stoi = {w: i for i, w in enumerate(itos)}
speakers = tok['speakers']
speaker_ids = [stoi[s] for s in speakers]
config = v3['config']


def dump(name, obj):
    path = os.path.join(args.out, name)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{name}: {os.path.getsize(path):,} bytes')


# ---------------------------------------------------------------------------
# 1. Vocabularies, exactly as stored in the checkpoints
# ---------------------------------------------------------------------------
assert len(v2['vocab_words']) == v2['config'].vocab_size
assert len(itos) == config.vocab_size
dump('nanogpt-vocab.json', {
    'source': SOURCE,
    'old': {'label': 'v2', 'minFreq': 10, 'words': v2['vocab_words']},
    'new': {'label': 'v3', 'minFreq': v3['train_info']['args']['min_freq'], 'words': itos},
})

# ---------------------------------------------------------------------------
# 2. Every run of 8 consecutive words in the transcript
# ---------------------------------------------------------------------------
with open(os.path.join(args.repo, 'input_texts/the_office.txt'), encoding='utf-8') as f:
    corpus = f.read()


def is_word(token):
    return token[:1].isalnum() and not is_speaker_tag(token)


def words_of(tokens):
    return [t for t in tokens if is_word(t)]


corpus_words = words_of(tokenize(corpus))
grams = {' '.join(corpus_words[i:i + NGRAM]) for i in range(len(corpus_words) - NGRAM + 1)}
print(f'transcript: {len(corpus_words):,} words, {len(grams):,} distinct runs of {NGRAM}')


def copied_run(tokens):
    w = words_of(tokens)
    return any(' '.join(w[i:i + NGRAM]) in grams for i in range(len(w) - NGRAM + 1))


# Bloom filter: FNV-1a (32-bit) with two seeds, double hashing, K probes.
BLOOM_BITS = 1 << 23
BLOOM_K = 6


def fnv1a(data, seed):
    h = seed
    for b in data:
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def bloom_positions(gram):
    data = gram.encode('utf-8')
    h1 = fnv1a(data, 2166136261)
    h2 = fnv1a(data, 0x9747B28C) | 1
    return [(h1 + i * h2) % BLOOM_BITS for i in range(BLOOM_K)]


bloom = bytearray(BLOOM_BITS // 8)
for g in grams:
    for p in bloom_positions(g):
        bloom[p >> 3] |= 1 << (p & 7)
with open(os.path.join(args.out, 'nanogpt-ngrams.bin'), 'wb') as f:
    f.write(bloom)
print(f'nanogpt-ngrams.bin: {len(bloom):,} bytes')

# ---------------------------------------------------------------------------
# 3. Samples from the v3 model, with the README's sampling defaults
# ---------------------------------------------------------------------------
model = TransformerLM(config)
model.load_state_dict(v3['model_state_dict'])
model.eval()

SAMPLING = {'top_k': 50, 'top_p': 0.92, 'repetition_penalty': 1.15, 'max_new_tokens': 80}
PROMPTS = [
    {'you': 'JIM', 'character': 'DWIGHT', 'message': 'Dwight, have you seen my stapler?'},
    {'you': 'PAM', 'character': 'MICHAEL', 'message': 'Michael, corporate is on the phone.'},
    {'you': 'MICHAEL', 'character': 'JIM', 'message': 'Jim, I need you in the conference room.'},
    {'you': 'GUEST', 'character': 'KEVIN', 'message': 'What did you have for lunch?'},
]
TEMPERATURES = [0.5, 0.8, 1.1]
SEEDS = [1, 2, 3]


def sample(prompt, temperature, seed):
    torch.manual_seed(seed)
    ids = ([stoi[f"<{prompt['you']}>"]] + encode_v3(prompt['message'], stoi)
           + [stoi[f"<{prompt['character']}>"]])
    with torch.no_grad():
        out = model.generate(idx=torch.tensor([ids]), temperature=temperature,
                             ban_token_ids=[0], stop_token_ids=speaker_ids, **SAMPLING)
    new_ids = out[0, len(ids):].tolist()
    if new_ids and new_ids[-1] in speaker_ids:
        new_ids = new_ids[:-1]
    return [itos[i] for i in new_ids]


samples = []
excluded = 0
for pi, prompt in enumerate(PROMPTS):
    for temperature in TEMPERATURES:
        for seed in SEEDS:
            tokens = sample(prompt, temperature, seed)
            entry = {'prompt': pi, 'temperature': temperature, 'seed': seed}
            if copied_run(tokens):
                excluded += 1
                entry['excluded'] = True
            else:
                entry['text'] = detokenize(tokens, tok['casing'])
            samples.append(entry)

dump('nanogpt-samples.json', {
    'source': SOURCE,
    'checkpoint': 'best_model_v3.pt',
    'sampling': {'topK': 50, 'topP': 0.92, 'repetitionPenalty': 1.15, 'maxTokens': 80},
    'prompts': PROMPTS,
    'temperatures': TEMPERATURES,
    'seeds': SEEDS,
    'total': len(samples),
    'excluded': excluded,
    'samples': samples,
})
print(f'samples: {len(samples)} drawn, {excluded} dropped for a copied run of {NGRAM} words')

# ---------------------------------------------------------------------------
# 4. 8-bit copy of the v3 weights: one scale per output row
# ---------------------------------------------------------------------------
state = v3['model_state_dict']
assert torch.equal(state['transformer.wte.weight'], state['lm_head.weight'])  # tied

blob = bytearray()
tensors = []
dequantized = {}
for name, tensor in state.items():
    if name == 'lm_head.weight':
        continue
    w = tensor.numpy().astype(np.float32)
    if w.ndim == 1:
        tensors.append({'name': name, 'shape': list(w.shape), 'kind': 'f32', 'offset': len(blob)})
        blob += w.tobytes()
        dequantized[name] = torch.from_numpy(w.copy())
        continue
    scale = np.abs(w).max(axis=1) / 127.0
    scale[scale == 0] = 1.0
    q = np.clip(np.rint(w / scale[:, None]), -127, 127).astype(np.int8)
    tensors.append({'name': name, 'shape': list(w.shape), 'kind': 'i8',
                    'offset': len(blob), 'scales': len(blob) + q.size})
    blob += q.tobytes()
    blob += scale.astype(np.float32).tobytes()
    dequantized[name] = torch.from_numpy(q.astype(np.float32) * scale[:, None].astype(np.float32))
dequantized['lm_head.weight'] = dequantized['transformer.wte.weight']

with open(os.path.join(args.out, 'nanogpt-model.bin'), 'wb') as f:
    f.write(blob)
print(f'nanogpt-model.bin: {len(blob):,} bytes')

# Reference values so the browser code can be checked against PyTorch.
quantized_model = TransformerLM(config)
quantized_model.load_state_dict(dequantized)
quantized_model.eval()
check_ids = [stoi['<JIM>']] + encode_v3(PROMPTS[0]['message'], stoi) + [stoi['<DWIGHT>']]
with torch.no_grad():
    logits_q = quantized_model(torch.tensor([check_ids]))[0][0, -1]
    logits_f = model(torch.tensor([check_ids]))[0][0, -1]
top = torch.topk(logits_q, 5)
print('top-5 after the check prompt, 8-bit :', [itos[i] for i in top.indices.tolist()])
print('top-5 after the check prompt, float :', [itos[i] for i in torch.topk(logits_f, 5).indices.tolist()])
print(f'largest logit difference, 8-bit against float: {(logits_q - logits_f).abs().max().item():.4f}')

dump('nanogpt-model.json', {
    'source': SOURCE,
    'checkpoint': 'best_model_v3.pt',
    'config': {'blockSize': config.block_size, 'vocabSize': config.vocab_size,
               'nLayer': config.n_layer, 'nHead': config.n_head, 'nEmbd': config.n_embd},
    'bytes': len(blob),
    'tensors': tensors,
    'speakers': speakers,
    'casing': tok['casing'],
    'bloom': {'bits': BLOOM_BITS, 'k': BLOOM_K, 'ngram': NGRAM},
    'check': {'ids': check_ids,
              'top': top.indices.tolist(),
              'logits': [round(v, 4) for v in top.values.tolist()]},
})
