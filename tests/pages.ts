export const CASE_STUDIES = ['causal-probe', 'grokking', 'superposition', 'natural-deduction', 'causal-interventions'] as const;
export const BUILD_STUDIES = ['serial-typist', 'nanogpt'] as const;

export const PAGES = ['/', ...CASE_STUDIES.map((slug) => `/research/${slug}/`), ...BUILD_STUDIES.map((slug) => `/builds/${slug}/`), '/writing/', '/writing/fiction/', '/writing/fiction/hope/', '/writing/fiction/just-do-it/', '/404.html'];

export const SECTIONS = ['research', 'builds', 'writing', 'talks', 'honours', 'beyond', 'news', 'now', 'timeline', 'about'];

export const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1080 },
];
