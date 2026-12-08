// Small DOM and SVG helpers shared by the demos.
type Attrs = Record<string, string | number | boolean | undefined>;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  set(node, attrs);
  node.append(...children);
  return node;
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string)[]): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  set(node, attrs);
  node.append(...children);
  return node;
}

function set(node: Element, attrs: Attrs) {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (key === 'class') node.setAttribute('class', String(value));
    else if (key === 'text') node.textContent = String(value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
}

export const fmt = (value: number, digits = 0) => value.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const pct = (value: number, digits = 1) => `${fmt(value * 100, digits)}%`;

/** Radio-style segmented control built on native inputs, so arrow keys work without extra code. */
export function segmented(name: string, legend: string, options: { value: string; label: string }[], selected: string, onChange: (value: string) => void) {
  const group = el('fieldset', { class: 'dm-seg' }, el('legend', { class: 'dm-label', text: legend }));
  const row = el('div', { class: 'dm-seg__row' });
  for (const option of options) {
    const input = el('input', { type: 'radio', name, value: option.value, id: `${name}-${option.value}`, checked: option.value === selected });
    input.addEventListener('change', () => input.checked && onChange(option.value));
    row.append(input, el('label', { for: `${name}-${option.value}`, text: option.label }));
  }
  group.append(row);
  return group;
}

/** Hands a loaded demo to the loader (see loader.ts). */
export function announce(kind: string, mount: unknown) {
  document.dispatchEvent(new CustomEvent('demo:ready', { detail: { kind, mount } }));
}
