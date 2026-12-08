export const CASE_STUDIES = ['causal-probe', 'grokking', 'superposition', 'natural-deduction', 'causal-interventions'] as const;

export const PAGES = ['/', ...CASE_STUDIES.map((slug) => `/research/${slug}/`), '/writing/', '/404.html'];

export const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1080 },
];
