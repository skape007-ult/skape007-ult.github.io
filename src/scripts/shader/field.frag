#version 300 es
precision highp float;

// Activation field: a token x layer grid of soft cells. A vertical probe line
// drifts across it and lights the cells it crosses. Purely decorative.

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;    // drawing buffer size in pixels
uniform vec2 uGrid;   // columns (tokens), rows (layers)
uniform float uTime;  // seconds
uniform float uProbe; // probe position across the width, 0..1
uniform float uDir;   // smoothed probe direction, -1..1
uniform vec3 uBg;
uniform vec3 uLine;
uniform vec3 uSurface;
uniform vec3 uAccent;
uniform vec3 uNeg;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 g = vUv * uGrid;
  vec2 id = floor(g);

  // Rounded cell, measured in pixels so edges stay soft at any size.
  vec2 cellPx = uRes / uGrid;
  vec2 p = (fract(g) - 0.5) * cellPx;
  float gap = max(1.0, min(cellPx.x, cellPx.y) * 0.1);
  vec2 halfSize = cellPx * 0.5 - gap;
  float radius = min(halfSize.x, halfSize.y) * 0.34;
  vec2 q = abs(p) - halfSize + radius;
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  float cell = 1.0 - smoothstep(-0.7, 0.7, dist);

  // Low-amplitude resting activations.
  float h = hash(id);
  float h2 = hash(id + 57.0);
  float t = uTime * 0.35 + h * 6.2832;
  float rest = 0.5 + 0.5 * sin(t + 1.7 * sin(t * 0.43 + h2 * 6.2832));
  vec3 col = mix(uSurface, uLine, rest * rest);

  // Probe response: sharp ahead of the line, a short afterglow behind it.
  float s = ((id.x + 0.5) / uGrid.x - uProbe) * uGrid.x;
  float behind = step(0.0, -s * uDir);
  float sigma = mix(1.0, mix(1.0, 4.0, abs(uDir)), behind);
  float glow = exp(-(s * s) / (2.0 * sigma * sigma));
  float response = smoothstep(0.45, 0.95, h2 + 0.18 * sin(uTime * 0.9 + h * 31.0));
  float negative = step(0.95, hash(id + 113.0));
  float lit = glow * max(response, negative * 0.9);
  col = mix(col, mix(uAccent, uNeg, negative), lit * 0.92);
  col += uAccent * glow * 0.03;

  vec3 outColor = mix(uBg, col, cell);

  // The probe itself: a one-pixel line.
  float lineDist = abs(vUv.x - uProbe) * uRes.x;
  outColor = mix(outColor, uAccent, (1.0 - smoothstep(0.5, 1.5, lineDist)) * 0.5);

  fragColor = vec4(outColor, 1.0);
}
