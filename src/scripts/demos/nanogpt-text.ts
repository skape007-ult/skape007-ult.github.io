// Ports of the tokenizers in data/tokenizer.py of the nanogpt-experiments repository.

/** Sentence the tokenizer playground opens with. */
export const DEFAULT_SENTENCE = 'Is the stapler in jello again, Dwight? How preposterous.';

// Python's \w covers letters and digits in any script, so "not a word character" is spelt out here.
const TOKEN = /<[A-Z0-9_]+>|[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*|\.{2,}|[^\p{L}\p{N}_\s]/gu;
const TAG = /^<[A-Z0-9_]+>$/;

export const isTag = (token: string) => TAG.test(token);
export const isWord = (token: string) => /^[A-Za-z0-9]/.test(token);

/** v1/v2, as the training text was split: on whitespace only, case kept, punctuation left on the word. */
export function tokenizeOld(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** v3 `tokenize()`: speaker tags, lower-cased words (contractions and hyphens kept whole), punctuation on its own. */
export function tokenizeNew(text: string): string[] {
  const clean = text.replace(/[’‘�]/g, "'").replace(/[“”]/g, '"');
  return Array.from(clean.matchAll(TOKEN), (match) => (isTag(match[0]) ? match[0] : match[0].toLowerCase()));
}

const SENTENCE_END = new Set(['.', '!', '?', '...']);
const NO_SPACE_BEFORE = new Set(['.', ',', '!', '?', ';', ':', ')', '...', '%']);
const NO_SPACE_AFTER = new Set(['(', '$', '#']);
const ALNUM = /^[\p{L}\p{N}]/u;

/** v3 `detokenize()`: casing restored, sentence starts and "I" capitalised, punctuation attached. */
export function detokenize(tokens: string[], casing: Record<string, string>): string {
  let out = '';
  let capitalize = true;
  let lineStart = true;
  let quoteOpen = false;
  let prev: string | undefined;
  for (const token of tokens) {
    if (isTag(token)) {
      const name = token
        .slice(1, -1)
        .split('_')
        .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
        .join(' ');
      out += `${out ? '\n' : ''}${name}:`;
      capitalize = true;
      lineStart = false;
      quoteOpen = false;
      prev = token;
      continue;
    }
    let word = casing[token] ?? token;
    if (token === 'i' || token.startsWith("i'")) word = `I${token.slice(1)}`;
    if (capitalize && ALNUM.test(word)) {
      word = word.charAt(0).toUpperCase() + word.slice(1);
      capitalize = false;
    }
    let space: boolean;
    if (token === '"') {
      space = !quoteOpen && !lineStart;
      quoteOpen = !quoteOpen;
    } else {
      space = !(lineStart || NO_SPACE_BEFORE.has(token) || (prev !== undefined && NO_SPACE_AFTER.has(prev)) || (prev === '"' && quoteOpen));
    }
    out += (space ? ' ' : '') + word;
    lineStart = false;
    if (SENTENCE_END.has(token)) capitalize = true;
    prev = token;
  }
  return out.trim();
}
